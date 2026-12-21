import { createHash, randomUUID } from 'node:crypto';
import { ProblemError } from '../../../shared/problems.js';
import { traceIdFromTraceparent } from '../../../shared/trace.js';

/** @typedef {import('../repository/submissions.repository.js').Submission} Submission */

export class SubmissionService {
  /**
   * @param {{
   *   labRepository: import('../../labs/repository/labs.repository.js').LabRepository,
   *   submissionRepository: import('../repository/submissions.repository.js').SubmissionRepository,
   *   judgeJobsRepository?: import('../../grading/repository/judge-jobs.repository.js').JudgeJobsRepository,
   *   observability?: import('../../observability/service/observability.service.js').ObservabilityService | null,
   *   now: () => Date,
   * }} deps
   */
  constructor({
    labRepository,
    submissionRepository,
    judgeJobsRepository,
    observability = null,
    now,
  }) {
    this.labRepository = labRepository;
    this.submissionRepository = submissionRepository;
    this.judgeJobsRepository = judgeJobsRepository;
    this.observability = observability;
    this.now = now;
  }

  /**
   * @param {{
   *   studentId: string,
   *   labId: string,
   *   idempotencyKey: string,
   *   language: 'cpp',
   *   source: string,
   *   requestId?: string | null,
   *   traceparent?: string | null,
   *   traceId?: string | null,
   *   parentSpanId?: string | null,
   * }} input
   * @returns {Promise<{ submission: Submission, replayed: boolean }>}
   */
  async submit({
    studentId,
    labId,
    idempotencyKey,
    language,
    source,
    requestId = null,
    traceparent = null,
    traceId = null,
    parentSpanId = null,
  }) {
    const lab = await this.labRepository.findForStudent(labId, studentId);
    if (!lab)
      throw new ProblemError(
        'lab-not-found',
        `No lab "${labId}" is open to you.`,
      );

    const fingerprint = createHash('sha256')
      .update(JSON.stringify([language, source]))
      .digest('hex');
    const existing = await this.submissionRepository.findByIdempotencyKey(
      studentId,
      labId,
      idempotencyKey,
    );
    // Replay before the deadline check: a retry of an accepted request must not turn into 409.
    if (existing) return this.#replay(existing, fingerprint);

    const now = this.now();
    if (now >= lab.deadline) {
      throw new ProblemError(
        'lab-closed',
        `The deadline was ${lab.deadline.toISOString()}.`,
      );
    }

    const { submission, created } =
      await this.submissionRepository.insertIfAbsent({
        id: randomUUID(),
        labId,
        studentId,
        language,
        source,
        status: 'queued',
        createdAt: now.toISOString(),
        idempotencyKey,
        fingerprint,
      });
    if (!created) return this.#replay(submission, fingerprint);
    if (this.judgeJobsRepository) {
      const enqueueStarted = this.now();
      await this.judgeJobsRepository.enqueue(submission.id, now, {
        requestId,
        traceparent,
      });
      const enqueueEnded = this.now();
      const resolvedTraceId = traceId ?? traceIdFromTraceparent(traceparent);
      if (this.observability && resolvedTraceId) {
        await this.observability.recordSpan({
          traceId: resolvedTraceId,
          parentSpanId,
          name: 'queue.enqueue',
          service: 'api',
          submissionId: submission.id,
          requestId,
          startedAt: enqueueStarted.toISOString(),
          endedAt: enqueueEnded.toISOString(),
          durationMs: Math.max(
            0,
            enqueueEnded.getTime() - enqueueStarted.getTime(),
          ),
          attributes: { labId },
        });
        await this.observability.recordLog({
          level: 'info',
          service: 'api',
          event: 'submission.queued',
          message: 'Submission accepted and queued for judging',
          submissionId: submission.id,
          requestId,
          traceId: resolvedTraceId,
          fields: { labId },
        });
      }
    }
    return { submission, replayed: false };
  }

  /**
   * A student reads their own submission; staff read those of labs they can see.
   * Anyone else gets the same 404 as for a missing id.
   * @param {import('../../labs/repository/labs.repository.js').Viewer} user
   * @param {string} id
   * @returns {Promise<Submission & {deduction?:number}>}
   */
  async getVisible(user, id) {
    const submission = await this.submissionRepository.findById(id);
    const visible =
      submission &&
      (user.role === 'student'
        ? submission.studentId === user.id
        : Boolean(
            await this.labRepository.findForUser(submission.labId, user),
          ));
    if (!submission || !visible) {
      throw new ProblemError(
        'submission-not-found',
        `No submission "${id}" is open to you.`,
      );
    }
    const deduction = await this.judgeJobsRepository?.publishedDeduction(
      submission.labId,
      id,
    );
    return { ...submission, ...(deduction === undefined ? {} : { deduction }) };
  }

  /** @param {Submission} submission @param {string} fingerprint */
  #replay(submission, fingerprint) {
    if (submission.fingerprint !== fingerprint) {
      throw new ProblemError(
        'idempotency-key-reused',
        'This Idempotency-Key was first used with a different language or source.',
      );
    }
    return { submission, replayed: true };
  }
}
