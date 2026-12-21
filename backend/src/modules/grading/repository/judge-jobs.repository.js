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
 *   getSubmissionContext(submissionId: string): Promise<JobSubmissionContext | null>,
 *   completeJob(jobId: string, submissionId: string, verdicts: VerdictInput[], now?: Date): Promise<void>,
 *   failJob(jobId: string, submissionId: string, now?: Date): Promise<JudgeJob | null>,
 *   recordLlmCall(submissionId: string, call: import('../service/constraint-judge.js').CallRecord): Promise<void>,
 *   labLlmCostUsd(labId: string): Promise<number>,
 *   findVerdictsBySubmission(submissionId: string): Promise<StoredVerdict[]>,
 *   findJobsBySubmission(submissionId: string): Promise<JudgeJob[]>,
 *   findReviewQueue(labId: string): Promise<ReviewRow[]>,
 *   findReviewRow(labId: string, verdictId: string): Promise<ReviewRow | null>,
 *   publish(labId:string,key:string,now:Date,snapshot:(rows:ReviewRow[])=>Record<string,number>):Promise<{publishedAt:string,replayed:boolean}>,
 *   publishedDeduction(labId:string,submissionId:string):Promise<number|undefined>,
 *   saveDecision(verdictId: string, decision: Decision): Promise<void>,
 * }} JudgeJobsRepository
 */

export {};
