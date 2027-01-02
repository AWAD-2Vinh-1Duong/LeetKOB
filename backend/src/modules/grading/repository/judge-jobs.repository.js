/**
 * The judge job queue and verdict store. Implementations:
 * `judge-jobs.repository.memory.js` (tests) and `judge-jobs.repository.postgres.js`.
 * Only `src/container.js` may import an implementation.
 *
 * @typedef {'queued' | 'running' | 'completed' | 'failed'} JudgeJobStatus
 * @typedef {{
 *   id: string,
 *   submissionId: string,
 *   status: JudgeJobStatus,
 *   attempts: number,
 *   maxAttempts: number,
 *   lockedAt: string | null,
 *   lockedBy: string | null,
 *   createdAt: string,
 *   updatedAt: string,
 *   requestId: string | null,
 *   traceparent: string | null,
 * }} JudgeJob
 * @typedef {{
 *   constraintId: string,
 *   verdict: 'pass' | 'violation' | 'unsure',
 *   reason?: string,
 *   evidence: Array<{ line: number, text: string }>,
 *   deduction?: number,
 * }} VerdictInput
 * @typedef {{
 *   id: string,
 *   submissionId: string,
 *   constraintId: string,
 *   verdict: 'pass' | 'violation' | 'unsure',
 *   reason?: string,
 *   evidence: Array<{ line: number, text: string }>,
 *   deduction: number,
 *   isReviewed: boolean,
 *   reviewedBy: string | null,
 *   reviewedAt: string | null,
 *   createdAt: string,
 * }} StoredVerdict
 * @typedef {{
 *   verdict: 'pass' | 'violation',
 *   evidence: Array<{ line: number, text: string }>,
 *   deduction: number,
 *   reviewedBy: string,
 *   reviewedAt: string,
 * }} Decision
 * @typedef {{
 *   id: string,
 *   oldVerdict: 'pass' | 'violation' | 'unsure',
 *   oldEvidence: Array<{ line: number, text: string }>,
 *   newVerdict: 'pass' | 'violation',
 *   newEvidence: Array<{ line: number, text: string }>,
 *   changedBy: string,
 *   changedAt: string,
 * }} DecisionChange
 * @typedef {{
 *   id: string,
 *   submissionId: string,
 *   studentId: string,
 *   source: string,
 *   constraintId: string,
 *   proposal: { reason?: string, verdict: 'pass' | 'violation' | 'unsure', evidence: Array<{ line: number, text: string }> },
 *   decision: Decision | null,
 * }} ReviewRow
 * @typedef {{
 *   submission: { id: string, labId: string, studentId: string, language: 'cpp', source: string },
 *   lab: {
 *     id: string,
 *     statement: string,
 *     tests: Array<{ input: string, expectedOutput: string }>,
 *     constraints: Array<{ id: string, text: string, deduction: number }>,
 *   },
 *   student: { id: string, email?: string },
 * }} JobSubmissionContext
 * @typedef {{
 *   enqueue(submissionId: string, now?: Date, context?: { requestId?: string | null, traceparent?: string | null }): Promise<{ job: JudgeJob, created: boolean }>,
 *   queueStats(now?: Date): Promise<{ depth: number, oldestAgeSeconds: number }>,
 *   claimNext(workerId: string, now?: Date): Promise<JudgeJob | null>,
 *   renewJob(jobId: string, workerId: string, now?: Date): Promise<void>,
 *   getSubmissionContext(submissionId: string): Promise<JobSubmissionContext | null>,
 *   completeJob(jobId: string, submissionId: string, verdicts: VerdictInput[], now?: Date, accepted?: boolean | null): Promise<void>,
 *   failJob(jobId: string, submissionId: string, now?: Date): Promise<JudgeJob | null>,
 *   recordLlmCall(submissionId: string, call: import('../service/constraint-judge.js').CallRecord): Promise<void>,
 *   labLlmCostUsd(labId: string): Promise<number>,
 *   findVerdictsBySubmission(submissionId: string): Promise<StoredVerdict[]>,
 *   findJobsBySubmission(submissionId: string): Promise<JudgeJob[]>,
 *   findReviewQueue(labId: string): Promise<ReviewRow[]>,
 *   findReviewRow(labId: string, verdictId: string): Promise<ReviewRow | null>,
 *   publish(labId:string,key:string,now:Date,snapshot:(rows:ReviewRow[],unjudged:number)=>Record<string,number>):Promise<{publishedAt:string,replayed:boolean}>,
 *   findPublishedAt(labId: string): Promise<string | undefined>,
 *   saveDecision(verdictId: string, decision: Decision): Promise<boolean>,
 *   findDecisionChanges(verdictId: string): Promise<DecisionChange[]>,
 * }} JudgeJobsRepository
 *
 * `publish` stores one publication per lab: once there is one, it returns that one.
 * `saveDecision` returns false, and stores nothing, once the lab is published. It stores the
 * decision and its `DecisionChange` together or not at all.
 * `findDecisionChanges` lists the newest change first.
 */

/**
 * The history entry for a decision (FAQ-10), or null when the same person sends the same
 * decision again, as a retried request does.
 * @param {ReviewRow['proposal']} proposal what the first decision replaces
 * @param {Decision | null} previous
 * @param {Decision} next
 * @returns {Omit<DecisionChange, 'id'> | null}
 */
export function decisionChange(proposal, previous, next) {
  const lines = (/** @type {Decision} */ d) =>
    d.evidence
      .map((e) => e.line)
      .sort((a, b) => a - b)
      .join();
  if (
    previous &&
    previous.verdict === next.verdict &&
    previous.reviewedBy === next.reviewedBy &&
    lines(previous) === lines(next)
  ) {
    return null;
  }
  const old = previous ?? proposal;
  return {
    oldVerdict: old.verdict,
    oldEvidence: old.evidence,
    newVerdict: next.verdict,
    newEvidence: next.evidence,
    changedBy: next.reviewedBy,
    changedAt: next.reviewedAt,
  };
}

/**
 * How long a `running` job may go without `renewJob` before another worker may take it:
 * its worker was killed. The worker renews several times within it. `completeJob` and
 * `failJob` ignore a finished job, so a slow worker that comes back changes nothing.
 */
export const JOB_LEASE_MS = 2 * 60 * 1000;
