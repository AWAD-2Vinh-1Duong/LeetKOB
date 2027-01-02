import { createHash, randomUUID } from 'node:crypto';
import { decisionChange, JOB_LEASE_MS } from './judge-jobs.repository.js';

/** @typedef {import('./judge-jobs.repository.js').JudgeJob} JudgeJob */
/** @typedef {import('./judge-jobs.repository.js').VerdictInput} VerdictInput */
/** @typedef {import('./judge-jobs.repository.js').StoredVerdict} StoredVerdict */
/** @typedef {import('./judge-jobs.repository.js').JobSubmissionContext} JobSubmissionContext */
/** @typedef {import('./judge-jobs.repository.js').ReviewRow} ReviewRow */
/** @typedef {import('./judge-jobs.repository.js').Decision} Decision */
/** @typedef {import('./judge-jobs.repository.js').DecisionChange} DecisionChange */

const REVIEW_SELECT = `SELECT v.id, v.submission_id AS "submissionId", s.student_id AS "studentId",
         s.source, v.constraint_id AS "constraintId", v.verdict, v.evidence, v.unsure_reason,
         v.decision, v.decision_evidence AS "decisionEvidence", v.deduction,
         v.reviewed_by AS "reviewedBy", v.reviewed_at AS "reviewedAt"
  FROM verdicts v
  JOIN submissions s ON s.id = v.submission_id`;

/**
 * @param {Record<string, any>} row
 * @returns {ReviewRow}
 */
function mapReviewRow(row) {
  return {
    id: String(row.id),
    submissionId: String(row.submissionId),
    studentId: String(row.studentId),
    source: String(row.source),
    constraintId: String(row.constraintId),
    proposal: {
      verdict: row.verdict,
      evidence: Array.isArray(row.evidence) ? row.evidence : [],
      ...(row.unsure_reason ? { reason: String(row.unsure_reason) } : {}),
    },
    decision: row.decision
      ? {
          verdict: row.decision,
          evidence: Array.isArray(row.decisionEvidence)
            ? row.decisionEvidence
            : [],
          deduction: Number(row.deduction),
          reviewedBy: String(row.reviewedBy),
          reviewedAt: new Date(row.reviewedAt).toISOString(),
        }
      : null,
  };
}

/**
 * Deterministic 64-char hex id for (submissionId, constraintId) so verdict inserts
 * are idempotent via the primary key without requiring an extra unique constraint.
 * @param {string} submissionId
 * @param {string} constraintId
 */
function deterministicVerdictId(submissionId, constraintId) {
  return createHash('sha256')
    .update(`${submissionId}\0${constraintId}`)
    .digest('hex');
}

/**
 * @param {Record<string, any>} row
 * @returns {JudgeJob}
 */
function mapJobRow(row) {
  return {
    id: String(row.id),
    submissionId: String(row.submissionId),
    status: row.status,
    attempts: Number(row.attempts),
    maxAttempts: Number(row.maxAttempts),
    lockedAt: row.lockedAt ? new Date(row.lockedAt).toISOString() : null,
    lockedBy: row.lockedBy ? String(row.lockedBy) : null,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
    requestId: row.requestId ? String(row.requestId) : null,
    traceparent: row.traceparent ? String(row.traceparent) : null,
  };
}

export class PostgresJudgeJobsRepository {
  /** @param {{ pool: import('pg').Pool }} deps */
  constructor({ pool }) {
    this.pool = pool;
  }

  /**
   * Idempotently enqueues a job for a submission if one does not already exist.
   * @param {string} submissionId
   * @param {Date} [now]
   * @param {{ requestId?: string | null, traceparent?: string | null }} [context]
   * @returns {Promise<{ job: JudgeJob, created: boolean }>}
   */
  async enqueue(submissionId, now = new Date(), context = {}) {
    const id = randomUUID();
    const iso = now.toISOString();
    const inserted = await this.pool.query(
      `INSERT INTO judge_jobs (id, submission_id, status, created_at, updated_at, request_id, traceparent)
       SELECT $1::varchar, $2::varchar, 'queued', $3::timestamptz, $3::timestamptz, $4::varchar, $5::varchar
       WHERE NOT EXISTS (
         SELECT 1 FROM judge_jobs WHERE submission_id = $2::varchar
       )
       RETURNING id, submission_id AS "submissionId", status, attempts,
                 max_attempts AS "maxAttempts", locked_at AS "lockedAt",
                 locked_by AS "lockedBy", created_at AS "createdAt",
                 updated_at AS "updatedAt", request_id AS "requestId",
                 traceparent`,
      [
        id,
        submissionId,
        iso,
        context.requestId ?? null,
        context.traceparent ?? null,
      ],
    );

    if (inserted.rows.length > 0) {
      return { job: mapJobRow(inserted.rows[0]), created: true };
    }

    const existing = await this.pool.query(
      `SELECT id, submission_id AS "submissionId", status, attempts,
              max_attempts AS "maxAttempts", locked_at AS "lockedAt",
              locked_by AS "lockedBy", created_at AS "createdAt",
              updated_at AS "updatedAt", request_id AS "requestId",
              traceparent
       FROM judge_jobs
       WHERE submission_id = $1
       ORDER BY created_at ASC
       LIMIT 1`,
      [submissionId],
    );
    if (existing.rows.length === 0) {
      throw new Error(
        `Failed to resolve judge job for submission ${submissionId}`,
      );
    }
    return { job: mapJobRow(existing.rows[0]), created: false };
  }

  /**
   * @param {string} jobId
   * @param {string} workerId
   * @param {Date} [now]
   */
  async renewJob(jobId, workerId, now = new Date()) {
    await this.pool.query(
      `UPDATE judge_jobs SET locked_at = $3
       WHERE id = $1 AND locked_by = $2 AND status = 'running'`,
      [jobId, workerId, now.toISOString()],
    );
  }

  /**
   * Atomically claims the oldest waiting job using FOR UPDATE SKIP LOCKED. A job whose
   * worker died (locked longer than the lease) counts as waiting.
   * @param {string} workerId
   * @param {Date} [now]
   * @returns {Promise<JudgeJob | null>}
   */
  async claimNext(workerId, now = new Date()) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const staleBefore = new Date(now.getTime() - JOB_LEASE_MS).toISOString();
      // A worker that died on the last attempt left nobody to call failJob.
      await client.query(
        `WITH dead AS (
           UPDATE judge_jobs
           SET status = 'failed', locked_at = NULL, locked_by = NULL, updated_at = $2
           WHERE status = 'running' AND locked_at < $1 AND attempts >= max_attempts
           RETURNING submission_id
         )
         UPDATE submissions SET status = 'failed', updated_at = $2
         WHERE id IN (SELECT submission_id FROM dead)`,
        [staleBefore, now.toISOString()],
      );
      const selected = await client.query(
        `SELECT id, submission_id AS "submissionId"
         FROM judge_jobs
         WHERE attempts < max_attempts
           AND (status = 'queued' OR (status = 'running' AND locked_at < $1))
         ORDER BY created_at ASC
         FOR UPDATE SKIP LOCKED
         LIMIT 1`,
        [staleBefore],
      );

      if (selected.rows.length === 0) {
        await client.query('COMMIT');
        return null;
      }

      const { id, submissionId } = selected.rows[0];
      const iso = now.toISOString();

      const updated = await client.query(
        `UPDATE judge_jobs
         SET status = 'running',
             attempts = attempts + 1,
             locked_at = $2,
             locked_by = $3,
             updated_at = $2
         WHERE id = $1
         RETURNING id, submission_id AS "submissionId", status, attempts,
                   max_attempts AS "maxAttempts", locked_at AS "lockedAt",
                   locked_by AS "lockedBy", created_at AS "createdAt",
                   updated_at AS "updatedAt", request_id AS "requestId",
                   traceparent`,
        [id, iso, workerId],
      );

      await client.query(
        `UPDATE submissions
         SET status = 'running', updated_at = $2
         WHERE id = $1 AND status = 'queued'`,
        [submissionId, iso],
      );

      await client.query('COMMIT');
      return mapJobRow(updated.rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * @param {Date} [now]
   * @returns {Promise<{ depth: number, oldestAgeSeconds: number }>}
   */
  async queueStats(now = new Date()) {
    const res = await this.pool.query(
      `SELECT COUNT(*)::int AS depth,
              COALESCE(
                EXTRACT(EPOCH FROM ($1::timestamptz - MIN(created_at))),
                0
              )::float AS "oldestAgeSeconds"
       FROM judge_jobs
       WHERE status = 'queued' AND attempts < max_attempts`,
      [now.toISOString()],
    );
    const row = res.rows[0];
    return {
      depth: Number(row.depth),
      oldestAgeSeconds: Math.max(0, Number(row.oldestAgeSeconds)),
    };
  }

  /**
   * Loads submission source, lab statement/constraints, and student identity for grading.
   * @param {string} submissionId
   * @returns {Promise<JobSubmissionContext | null>}
   */
  async getSubmissionContext(submissionId) {
    const res = await this.pool.query(
      `SELECT s.id AS "submissionId",
              s.lab_id AS "labId",
              s.student_id AS "studentId",
              s.language AS "language",
              s.source AS "source",
              l.statement AS "statement",
              l.tests AS "tests",
              l.constraints AS "constraints",
              u.email AS "studentEmail"
       FROM submissions s
       JOIN labs l ON l.id = s.lab_id
       LEFT JOIN users u ON u.id = s.student_id
       WHERE s.id = $1`,
      [submissionId],
    );

    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    return {
      submission: {
        id: String(row.submissionId),
        labId: String(row.labId),
        studentId: String(row.studentId),
        language: row.language,
        source: String(row.source),
      },
      lab: {
        id: String(row.labId),
        statement: String(row.statement),
        tests: Array.isArray(row.tests) ? row.tests : [],
        constraints: Array.isArray(row.constraints) ? row.constraints : [],
      },
      student: {
        id: String(row.studentId),
        ...(row.studentEmail ? { email: String(row.studentEmail) } : {}),
      },
    };
  }

  /**
   * Atomically and idempotently persists verdicts and marks job & submission completed.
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
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const iso = now.toISOString();

      // After a lease expired two workers can hold one job. The first result stands.
      const open = await client.query(
        `SELECT id FROM judge_jobs
         WHERE id = $1 AND status IN ('queued', 'running') FOR UPDATE`,
        [jobId],
      );
      if (open.rows.length === 0) {
        await client.query('COMMIT');
        return;
      }

      for (const v of verdicts) {
        const verdictId = deterministicVerdictId(submissionId, v.constraintId);
        await client.query(
          `INSERT INTO verdicts (id, submission_id, constraint_id, verdict, evidence, deduction, is_reviewed, created_at, unsure_reason)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6, FALSE, $7, $8)
           ON CONFLICT (id) DO NOTHING`,
          [
            verdictId,
            submissionId,
            v.constraintId,
            v.verdict,
            JSON.stringify(v.evidence ?? []),
            v.deduction ?? 0,
            iso,
            v.verdict === 'unsure' ? (v.reason ?? null) : null,
          ],
        );
      }

      await client.query(
        `UPDATE submissions
         SET status = 'judged', updated_at = $2, accepted = $3
         WHERE id = $1`,
        [submissionId, iso, accepted],
      );

      await client.query(
        `UPDATE judge_jobs
         SET status = 'completed',
             locked_at = NULL,
             locked_by = NULL,
             updated_at = $2
         WHERE id = $1`,
        [jobId, iso],
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Re-queues the job if attempts remain; otherwise marks both job and submission failed.
   * @param {string} jobId
   * @param {string} submissionId
   * @param {Date} [now]
   * @returns {Promise<JudgeJob | null>}
   */
  async failJob(jobId, submissionId, now = new Date()) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const iso = now.toISOString();

      const updated = await client.query(
        `UPDATE judge_jobs
         SET status = CASE WHEN attempts < max_attempts THEN 'queued' ELSE 'failed' END,
             locked_at = NULL,
             locked_by = NULL,
             updated_at = $2
         WHERE id = $1 AND status = 'running'
         RETURNING id, submission_id AS "submissionId", status, attempts,
                   max_attempts AS "maxAttempts", locked_at AS "lockedAt",
                   locked_by AS "lockedBy", created_at AS "createdAt",
                   updated_at AS "updatedAt", request_id AS "requestId",
                   traceparent`,
        [jobId, iso],
      );

      if (updated.rows.length === 0) {
        await client.query('COMMIT');
        return null;
      }

      const job = mapJobRow(updated.rows[0]);
      await client.query(
        `UPDATE submissions
         SET status = $2, updated_at = $3
         WHERE id = $1`,
        [submissionId, job.status === 'failed' ? 'failed' : 'queued', iso],
      );

      await client.query('COMMIT');
      return job;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Persists an LLM call record into llm_call_logs.
   * @param {string} submissionId
   * @param {import('../service/constraint-judge.js').CallRecord} call
   */
  async recordLlmCall(submissionId, call) {
    await this.pool.query(
      `INSERT INTO llm_call_logs (
         id, submission_id, provider, provider_request_id, model,
         prompt, response, input_tokens, output_tokens, latency_ms, cost_usd
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        randomUUID(),
        submissionId,
        // Every call goes through 9router; call.model names the routed model (e.g. ocg/...).
        '9router',
        call.requestId,
        call.model,
        call.prompt,
        call.response,
        call.inputTokens,
        call.outputTokens,
        call.latencyMs,
        call.costUsd,
      ],
    );
  }

  /**
   * Total recorded model cost of a lab's submissions.
   * @param {string} labId
   * @returns {Promise<number>}
   */
  async labLlmCostUsd(labId) {
    const { rows } = await this.pool.query(
      `SELECT COALESCE(SUM(l.cost_usd), 0) AS total
         FROM llm_call_logs l JOIN submissions s ON s.id = l.submission_id
        WHERE s.lab_id = $1`,
      [labId],
    );
    return Number(rows[0].total);
  }

  /**
   * @param {string} submissionId
   * @returns {Promise<StoredVerdict[]>}
   */
  async findVerdictsBySubmission(submissionId) {
    const res = await this.pool.query(
      `SELECT id, submission_id AS "submissionId", constraint_id AS "constraintId",
              verdict, evidence, unsure_reason, deduction, is_reviewed AS "isReviewed",
              reviewed_by AS "reviewedBy", reviewed_at AS "reviewedAt",
              created_at AS "createdAt"
       FROM verdicts
       WHERE submission_id = $1
       ORDER BY constraint_id ASC`,
      [submissionId],
    );
    return res.rows.map((row) => ({
      id: String(row.id),
      submissionId: String(row.submissionId),
      constraintId: String(row.constraintId),
      verdict: row.verdict,
      evidence: Array.isArray(row.evidence) ? row.evidence : [],
      ...(row.unsure_reason ? { reason: String(row.unsure_reason) } : {}),
      deduction: Number(row.deduction),
      isReviewed: Boolean(row.isReviewed),
      reviewedBy: row.reviewedBy ? String(row.reviewedBy) : null,
      reviewedAt: row.reviewedAt
        ? new Date(row.reviewedAt).toISOString()
        : null,
      createdAt: new Date(row.createdAt).toISOString(),
    }));
  }

  /**
   * @param {string} submissionId
   * @returns {Promise<JudgeJob[]>}
   */
  async findJobsBySubmission(submissionId) {
    const res = await this.pool.query(
      `SELECT id, submission_id AS "submissionId", status, attempts,
              max_attempts AS "maxAttempts", locked_at AS "lockedAt",
              locked_by AS "lockedBy", created_at AS "createdAt",
              updated_at AS "updatedAt", request_id AS "requestId",
              traceparent
       FROM judge_jobs
       WHERE submission_id = $1
       ORDER BY created_at ASC`,
      [submissionId],
    );
    return res.rows.map(mapJobRow);
  }

  /**
   * @param {string} labId
   * @returns {Promise<ReviewRow[]>}
   */
  async findReviewQueue(labId) {
    const res = await this.pool.query(
      `${REVIEW_SELECT}
       WHERE s.lab_id = $1
       ORDER BY s.created_at ASC, s.id ASC, v.constraint_id ASC`,
      [labId],
    );
    return res.rows.map(mapReviewRow);
  }

  /**
   * @param {string} labId
   * @param {string} verdictId
   * @returns {Promise<ReviewRow | null>}
   */
  async findReviewRow(labId, verdictId) {
    const res = await this.pool.query(
      `${REVIEW_SELECT}
       WHERE s.lab_id = $1 AND v.id = $2`,
      [labId, verdictId],
    );
    return res.rows[0] ? mapReviewRow(res.rows[0]) : null;
  }

  /** @type {import('./judge-jobs.repository.js').JudgeJobsRepository['publish']} */
  publish = async (labId, key, now, snapshot) => {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM labs WHERE id=$1 FOR UPDATE', [labId]);
      const existing = await client.query(
        'SELECT published_at FROM lab_publications WHERE lab_id=$1 ORDER BY id DESC LIMIT 1',
        [labId],
      );
      if (existing.rows.length) {
        await client.query('COMMIT');
        return {
          publishedAt: existing.rows[0].published_at.toISOString(),
          replayed: true,
        };
      }
      // Count first, read the verdicts second. A worker stores its verdicts and the
      // `judged` status in one commit, so when nothing is left to judge the second query
      // sees every verdict. The other order can miss one that lands in between.
      const unjudged = await client.query(
        `SELECT COUNT(*)::int AS n FROM submissions
         WHERE lab_id=$1 AND status NOT IN ('judged', 'failed')`,
        [labId],
      );
      const rows = await client.query(REVIEW_SELECT + ' WHERE s.lab_id=$1', [
        labId,
      ]);
      const deductions = snapshot(
        rows.rows.map(mapReviewRow),
        unjudged.rows[0].n,
      );
      await client.query(
        'INSERT INTO lab_publications(lab_id,idempotency_key,published_at,deductions) VALUES ($1,$2,$3,$4)',
        [labId, key, now, deductions],
      );
      await client.query('COMMIT');
      return { publishedAt: now.toISOString(), replayed: false };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  };

  /**
   * @param {string} labId
   * @returns {Promise<string | undefined>}
   */
  async findPublishedAt(labId) {
    const { rows } = await this.pool.query(
      'SELECT published_at FROM lab_publications WHERE lab_id=$1 ORDER BY id DESC LIMIT 1',
      [labId],
    );
    return rows[0]?.published_at.toISOString();
  }

  /**
   * @param {string} verdictId
   * @param {Decision} decision
   * @returns {Promise<boolean>}
   */
  async saveDecision(verdictId, decision) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Waits for a publish of the same lab (it holds the row FOR UPDATE), so a decision
      // is either in the publication or refused, never written behind it.
      await client.query(
        `SELECT l.id FROM labs l
         JOIN submissions s ON s.lab_id = l.id
         JOIN verdicts v ON v.submission_id = s.id
         WHERE v.id = $1 FOR SHARE OF l`,
        [verdictId],
      );
      // Locks the verdict before reading the old decision, so two people deciding at the
      // same moment leave two entries, the second starting where the first ended.
      const current = await client.query(
        `${REVIEW_SELECT} WHERE v.id = $1 FOR UPDATE OF v`,
        [verdictId],
      );
      const { rowCount } = await client.query(
        `UPDATE verdicts v
         SET decision = $2, decision_evidence = $3::jsonb, deduction = $4,
             is_reviewed = TRUE, reviewed_by = $5, reviewed_at = $6
         WHERE v.id = $1 AND NOT EXISTS (
           SELECT 1 FROM submissions s
           JOIN lab_publications p ON p.lab_id = s.lab_id
           WHERE s.id = v.submission_id
         )`,
        [
          verdictId,
          decision.verdict,
          JSON.stringify(decision.evidence),
          decision.deduction,
          decision.reviewedBy,
          decision.reviewedAt,
        ],
      );
      if (rowCount === 1) {
        const row = mapReviewRow(current.rows[0]);
        const change = decisionChange(row.proposal, row.decision, decision);
        if (change) {
          await client.query(
            `INSERT INTO decision_changes
               (verdict_id, old_verdict, old_evidence, new_verdict, new_evidence, changed_by, changed_at)
             VALUES ($1, $2, $3::jsonb, $4, $5::jsonb, $6, $7)`,
            [
              verdictId,
              change.oldVerdict,
              JSON.stringify(change.oldEvidence),
              change.newVerdict,
              JSON.stringify(change.newEvidence),
              change.changedBy,
              change.changedAt,
            ],
          );
        }
      }
      await client.query('COMMIT');
      return rowCount === 1;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * @param {string} verdictId
   * @returns {Promise<DecisionChange[]>}
   */
  async findDecisionChanges(verdictId) {
    const { rows } = await this.pool.query(
      `SELECT id, old_verdict, old_evidence, new_verdict, new_evidence, changed_by, changed_at
       FROM decision_changes WHERE verdict_id = $1 ORDER BY id DESC`,
      [verdictId],
    );
    return rows.map((row) => ({
      id: String(row.id),
      oldVerdict: row.old_verdict,
      oldEvidence: row.old_evidence,
      newVerdict: row.new_verdict,
      newEvidence: row.new_evidence,
      changedBy: row.changed_by,
      changedAt: row.changed_at.toISOString(),
    }));
  }
}
