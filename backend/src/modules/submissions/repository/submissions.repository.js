/**
 * The submission store. Implementations: `submissions.repository.memory.js`,
 * `submissions.repository.postgres.js`.
 *
 * @typedef {{
 *   id: string, labId: string, studentId: string, language: 'cpp',
 *   status: 'queued' | 'compiling' | 'running' | 'judged' | 'failed',
 *   createdAt: string, idempotencyKey: string, fingerprint: string,
 *   source?: string,
 *   accepted?: boolean | null
 * }} Submission
 * @typedef {{
 *   findById(id: string): Promise<Submission | undefined>,
 *   findByIdempotencyKey(studentId: string, labId: string, idempotencyKey: string): Promise<Submission | undefined>,
 *   listByLab(labId: string, studentId?: string): Promise<Submission[]>,
 *   insertIfAbsent(submission: Submission, trace?: { requestId?: string | null, traceparent?: string | null }): Promise<{ submission: Submission, created: boolean } | null>,
 * }} SubmissionRepository
 *
 * `insertIfAbsent` returns null, and stores nothing, when the lab is already published.
 * `trace` goes on the judge job when the implementation queues it with the submission, so
 * the worker continues the request's trace.
 * `listByLab` is oldest first, for one student when `studentId` is given.
 * `accepted` is whether every test passed; null or absent while that is not known.
 */

export {};
