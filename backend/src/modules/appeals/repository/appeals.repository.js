/**
 * Published results, appeals and the log of mark changes. Implementations:
 * `appeals.repository.memory.js` (tests) and `appeals.repository.postgres.js`.
 * Only `src/container.js` may import an implementation.
 *
 * @typedef {{
 *   id: string,
 *   verdictId: string,
 *   status: 'pending' | 'accepted' | 'rejected',
 *   reason: string,
 *   createdAt: string,
 *   decidedBy: string | null,
 *   decidedAt: string | null,
 *   decisionReason: string | null,
 * }} Appeal
 * @typedef {{
 *   kind: 'appeal' | 'correction',
 *   oldMark: number,
 *   newMark: number,
 *   reason: string,
 *   changedBy: string,
 *   changedAt: string,
 *   idempotencyKey?: string | null,
 * }} MarkChange
 * @typedef {{
 *   verdictId: string,
 *   constraintId: string,
 *   constraint: string,
 *   deduction: number,
 *   evidence: Array<{ line: number, text: string }>,
 * }} Deduction
 *
 * Everything stored about one submission of a published lab. `deductions` holds only
 * confirmed violations; `changes` is oldest first. `source` is for staff.
 * @typedef {{
 *   submissionId: string,
 *   labId: string,
 *   studentId: string,
 *   source: string,
 *   createdAt: string,
 *   status: import('../../submissions/repository/submissions.repository.js').Submission['status'],
 *   accepted: boolean | null,
 *   graded: boolean,
 *   publishedAt: string,
 *   deductions: Deduction[],
 *   appeals: Appeal[],
 *   changes: MarkChange[],
 * }} PublishedRecord
 *
 * @typedef {{
 *   publishedAt(labId: string): Promise<string | undefined>,
 *   findPublished(submissionId: string): Promise<PublishedRecord | undefined>,
 *   findByAppeal(labId: string, appealId: string): Promise<PublishedRecord | undefined>,
 *   listPublished(labId: string, only: 'graded' | 'appealed'): Promise<PublishedRecord[]>,
 *   createAppeal(record: PublishedRecord, appeal: Appeal): Promise<boolean>,
 *   update(submissionId: string, plan: (record: PublishedRecord) => { appeal?: Appeal, change?: MarkChange }): Promise<PublishedRecord | undefined>,
 * }} AppealsRepository
 *
 * A submission created after the publication is not part of it and has no record.
 * `createAppeal` returns false when the deduction was already appealed. `update` locks the
 * submission, passes the current record to `plan`, and stores what it returns in one
 * transaction; `plan` may throw to store nothing.
 */

export {};
