import { createHash, randomUUID } from 'node:crypto';
import { decisionChange, JOB_LEASE_MS } from './judge-jobs.repository.js';

/** @typedef {import('./judge-jobs.repository.js').JudgeJob} JudgeJob */
/** @typedef {import('./judge-jobs.repository.js').VerdictInput} VerdictInput */
/** @typedef {import('./judge-jobs.repository.js').StoredVerdict} StoredVerdict */
/** @typedef {import('./judge-jobs.repository.js').JobSubmissionContext} JobSubmissionContext */
/** @typedef {import('./judge-jobs.repository.js').ReviewRow} ReviewRow */
/** @typedef {import('./judge-jobs.repository.js').Decision} Decision */
/** @typedef {import('./judge-jobs.repository.js').DecisionChange} DecisionChange */

/**
 * Deterministic 64-char hex id for (submissionId, constraintId) so verdict writes are idempotent.
 * @param {string} submissionId
 * @param {string} constraintId
 */
function deterministicVerdictId(submissionId, constraintId) {
  return createHash('sha256')
    .update(`${submissionId}\0${constraintId}`)
    .digest('hex');
}

// shortcut: in-memory queue for tests; production uses PostgresJudgeJobsRepository.
export class InMemoryJudgeJobsRepository {
  /**
   * @param {{
   *   submissionRepository?: import('../../submissions/repository/submissions.repository.js').SubmissionRepository,
   *   labRepository?: import('../../labs/repository/labs.repository.js').LabRepository,
   *   usersById?: Map<string, { id: string, email?: string }>,
   * }} [deps]
   */
  constructor(deps = {}) {
    this.submissionRepository = deps.submissionRepository;
    this.labRepository = deps.labRepository;
    this.usersById = deps.usersById ?? new Map();
    /** @type {Map<string, JudgeJob>} keyed by job.id */
    this.jobs = new Map();
    /** @type {Map<string, StoredVerdict>} keyed by deterministic verdict id */
    this.verdicts = new Map();
    /** @type {Array<{ submissionId: string, call: import('../service/constraint-judge.js').CallRecord }>} */
    this.llmCalls = [];
    /** @type {Map<string, Decision>} TA decisions, keyed by verdict id */
    this.decisions = new Map();
    /** @type {Map<string, DecisionChange[]>} oldest first, keyed by verdict id */
    this.decisionChanges = new Map();
  }

  /**
   * @param {string} submissionId
   * @param {Date} [now]
   * @param {{ requestId?: string | null, traceparent?: string | null }} [context]
   * @returns {Promise<{ job: JudgeJob, created: boolean }>}
   */
  async enqueue(submissionId, now = new Date(), context = {}) {
    for (const existing of this.jobs.values()) {
      if (existing.submissionId === submissionId) {
        return { job: existing, created: false };
      }
    }
    const iso = now.toISOString();
    /** @type {JudgeJob} */
    const job = {
      id: randomUUID(),
      submissionId,
      status: 'queued',
      attempts: 0,
      maxAttempts: 3,
      lockedAt: null,
      lockedBy: null,
      createdAt: iso,
      updatedAt: iso,
      requestId: context.requestId ?? null,
      traceparent: context.traceparent ?? null,
    };
    this.jobs.set(job.id, job);
    return { job, created: true };
  }

  /** @param {string} jobId @param {string} workerId @param {Date} [now] */
  async renewJob(jobId, workerId, now = new Date()) {
    const job = this.jobs.get(jobId);
    if (job?.status === 'running' && job.lockedBy === workerId)
      job.lockedAt = now.toISOString();
  }

  /**
   * Claims the oldest job that is queued, or whose worker died, with attempts left.
   * @param {string} workerId
   * @param {Date} [now]
   * @returns {Promise<JudgeJob | null>}
   */
  async claimNext(workerId, now = new Date()) {
    const staleBefore = new Date(now.getTime() - JOB_LEASE_MS).toISOString();
    /** @param {JudgeJob} j */
    const stale = (j) =>
      j.status === 'running' && j.lockedAt !== null && j.lockedAt < staleBefore;
    for (const j of this.jobs.values()) {
      if (stale(j) && j.attempts >= j.maxAttempts)
        await this.failJob(j.id, j.submissionId, now);
    }
    const candidates = [...this.jobs.values()]
      .filter(
        (j) =>
          (j.status === 'queued' || stale(j)) && j.attempts < j.maxAttempts,
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    const next = candidates[0];
    if (!next) return null;

    const iso = now.toISOString();
    next.status = 'running';
    next.attempts += 1;
    next.lockedAt = iso;
    next.lockedBy = workerId;
    next.updatedAt = iso;

    if (this.submissionRepository) {
      const sub = await this.submissionRepository.findById(next.submissionId);
      if (sub) sub.status = 'running';
    }
    return { ...next };
  }

  /**
   * @param {Date} [now]
   * @returns {Promise<{ depth: number, oldestAgeSeconds: number }>}
   */
  async queueStats(now = new Date()) {
    const waiting = [...this.jobs.values()].filter(
      (j) => j.status === 'queued' && j.attempts < j.maxAttempts,
    );
    if (waiting.length === 0) return { depth: 0, oldestAgeSeconds: 0 };
    const oldest = waiting.reduce(
      (min, j) => (j.createdAt < min ? j.createdAt : min),
      waiting[0].createdAt,
    );
    return {
      depth: waiting.length,
      oldestAgeSeconds: Math.max(
        0,
        (now.getTime() - new Date(oldest).getTime()) / 1000,
      ),
    };
  }

  /**
   * @param {string} submissionId
   * @returns {Promise<JobSubmissionContext | null>}
   */
  async getSubmissionContext(submissionId) {
    if (!this.submissionRepository || !this.labRepository) return null;
    const sub = await this.submissionRepository.findById(submissionId);
    if (!sub) return null;
    const lab = await this.labRepository.findForUser(sub.labId, {
      id: 'worker',
      role: 'admin',
    });
    if (!lab) return null;
    const student = this.usersById.get(sub.studentId) ?? { id: sub.studentId };
    return {
      submission: {
        id: sub.id,
        labId: sub.labId,
        studentId: sub.studentId,
        language: sub.language,
        source: sub.source ?? '',
      },
      lab: {
        id: lab.id,
        statement: lab.statement ?? '',
        tests: lab.tests ?? [],
        constraints: lab.constraints ?? [],
      },
      student,
    };
  }

  /**
   * Idempotently saves verdicts and marks both job and submission complete.
   * @param {string} jobId
   * @param {string} submissionId
   * @param {VerdictInput[]} verdicts
   * @param {Date} [now]
   * @param {boolean | null} [accepted]
   */
  async completeJob(
    jobId,
    submissionId,
    verdicts,
    now = new Date(),
    accepted = null,
  ) {
    const iso = now.toISOString();
    const job = this.jobs.get(jobId);
    if (!job || job.status === 'completed' || job.status === 'failed') return;
    for (const v of verdicts) {
      const id = deterministicVerdictId(submissionId, v.constraintId);
      if (!this.verdicts.has(id)) {
        this.verdicts.set(id, {
          id,
          submissionId,
          constraintId: v.constraintId,
          verdict: v.verdict,
          evidence: v.evidence,
          ...(v.verdict === 'unsure' && v.reason ? { reason: v.reason } : {}),
          deduction: v.deduction ?? 0,
          isReviewed: false,
          reviewedBy: null,
          reviewedAt: null,
          createdAt: iso,
        });
      }
    }

    job.status = 'completed';
    job.lockedAt = null;
    job.lockedBy = null;
    job.updatedAt = iso;

    if (this.submissionRepository) {
      const sub = await this.submissionRepository.findById(submissionId);
      if (sub) {
        sub.status = 'judged';
        sub.accepted = accepted;
      }
    }
  }

  /**
   * Re-queues the job if attempts remain, otherwise marks both job and submission failed.
   * @param {string} jobId
   * @param {string} submissionId
   * @param {Date} [now]
   * @returns {Promise<JudgeJob | null>}
   */
  async failJob(jobId, submissionId, now = new Date()) {
    const job = this.jobs.get(jobId);
    if (job?.status !== 'running') return null;
    const iso = now.toISOString();
    const retryable = job.attempts < job.maxAttempts;
    job.status = retryable ? 'queued' : 'failed';
    job.lockedAt = null;
    job.lockedBy = null;
    job.updatedAt = iso;

    if (this.submissionRepository) {
      const sub = await this.submissionRepository.findById(submissionId);
      if (sub) sub.status = retryable ? 'queued' : 'failed';
    }
    return { ...job };
  }

  /**
   * @param {string} submissionId
   * @param {import('../service/constraint-judge.js').CallRecord} call
   */
  async recordLlmCall(submissionId, call) {
    this.llmCalls.push({ submissionId, call });
  }

  /**
   * Total recorded model cost of a lab's submissions.
   * @param {string} labId
   * @returns {Promise<number>}
   */
  async labLlmCostUsd(labId) {
    let total = 0;
    for (const { submissionId, call } of this.llmCalls) {
      const sub = await this.submissionRepository?.findById(submissionId);
      if (sub?.labId === labId) total += call.costUsd;
    }
    return total;
  }

  /**
   * @param {string} submissionId
   * @returns {Promise<StoredVerdict[]>}
   */
  async findVerdictsBySubmission(submissionId) {
    return [...this.verdicts.values()].filter(
      (v) => v.submissionId === submissionId,
    );
  }

  /**
   * @param {string} submissionId
   * @returns {Promise<JudgeJob[]>}
   */
  async findJobsBySubmission(submissionId) {
    return [...this.jobs.values()]
      .filter((j) => j.submissionId === submissionId)
      .map((j) => ({ ...j }));
  }

  /**
   * @param {string} labId
   * @returns {Promise<ReviewRow[]>}
   */
  async findReviewQueue(labId) {
    if (!this.submissionRepository) return [];
    /** @type {Array<{ row: ReviewRow, createdAt: string }>} */
    const rows = [];
    for (const v of this.verdicts.values()) {
      const sub = await this.submissionRepository.findById(v.submissionId);
      if (!sub || sub.labId !== labId) continue;
      rows.push({
        createdAt: sub.createdAt,
        row: {
          id: v.id,
          submissionId: v.submissionId,
          studentId: sub.studentId,
          source: sub.source ?? '',
          constraintId: v.constraintId,
          proposal: {
            verdict: v.verdict,
            evidence: v.evidence,
            ...(v.reason ? { reason: v.reason } : {}),
          },
          decision: this.decisions.get(v.id) ?? null,
        },
      });
    }
    rows.sort(
      (a, b) =>
        a.createdAt.localeCompare(b.createdAt) ||
        a.row.submissionId.localeCompare(b.row.submissionId) ||
        a.row.constraintId.localeCompare(b.row.constraintId),
    );
    return rows.map((r) => r.row);
  }

  /**
   * @param {string} labId
   * @param {string} verdictId
   * @returns {Promise<ReviewRow | null>}
   */
  async findReviewRow(labId, verdictId) {
    const rows = await this.findReviewQueue(labId);
    return rows.find((r) => r.id === verdictId) ?? null;
  }

  /** @type {Map<string, string>} publishedAt, keyed by lab id */
  publications = new Map();

  /** @type {import('./judge-jobs.repository.js').JudgeJobsRepository['publish']} */
  publish = async (labId, _key, now, snapshot) => {
    const rows = await this.findReviewQueue(labId);
    const submissions =
      (await this.submissionRepository?.listByLab(labId)) ?? [];
    const previous = this.publications.get(labId);
    if (previous) return { publishedAt: previous, replayed: true };
    snapshot(
      rows,
      submissions.filter((s) => !['judged', 'failed'].includes(s.status))
        .length,
    );
    const publishedAt = now.toISOString();
    this.publications.set(labId, publishedAt);
    return { publishedAt, replayed: false };
  };

  /** @param {string} labId */
  async findPublishedAt(labId) {
    return this.publications.get(labId);
  }

  /**
   * @param {string} verdictId
   * @param {Decision} decision
   */
  async saveDecision(verdictId, decision) {
    const v = this.verdicts.get(verdictId);
    const sub =
      v && (await this.submissionRepository?.findById(v.submissionId));
    if (!v || (sub && this.publications.has(sub.labId))) return false;
    const change = decisionChange(
      { verdict: v.verdict, evidence: v.evidence },
      this.decisions.get(verdictId) ?? null,
      decision,
    );
    if (change) {
      const changes = this.decisionChanges.get(verdictId) ?? [];
      changes.push({ id: String(changes.length + 1), ...change });
      this.decisionChanges.set(verdictId, changes);
    }
    this.decisions.set(verdictId, decision);
    v.deduction = decision.deduction;
    v.isReviewed = true;
    v.reviewedBy = decision.reviewedBy;
    v.reviewedAt = decision.reviewedAt;
    return true;
  }

  /** @param {string} verdictId */
  async findDecisionChanges(verdictId) {
    return [...(this.decisionChanges.get(verdictId) ?? [])].reverse();
  }
}
