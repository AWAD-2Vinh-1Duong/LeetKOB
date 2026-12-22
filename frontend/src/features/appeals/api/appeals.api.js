// Published results, appeals and corrections (docs/contract/appeals.md).

/** @typedef {{ line: number, text: string }} EvidenceLine */
/** @typedef {'pending' | 'accepted' | 'rejected'} AppealStatus */

/**
 * @typedef {object} Appeal
 * @property {string} id
 * @property {AppealStatus} status
 * @property {string} reason
 * @property {string} createdAt
 * @property {string | null} decidedBy
 * @property {string | null} decidedAt
 * @property {string | null} decisionReason
 */

/**
 * @typedef {object} Deduction
 * @property {string} verdictId
 * @property {string} constraintId
 * @property {string} constraint
 * @property {number} deduction
 * @property {EvidenceLine[]} evidence
 * @property {boolean} active false once an appeal on it was accepted
 * @property {Appeal | null} appeal
 */

/**
 * @typedef {object} MarkChange
 * @property {'appeal' | 'correction'} kind
 * @property {number} oldMark
 * @property {number} newMark
 * @property {string} reason
 * @property {string} changedBy
 * @property {string} changedAt
 */

/**
 * @typedef {object} Result
 * @property {string} publishedAt
 * @property {string} appealUntil
 * @property {boolean} graded the student's last submission, whose mark counts
 * @property {number} mark
 * @property {Deduction[]} deductions
 * @property {MarkChange[]} changes
 */

/** @typedef {Result & { submissionId: string, studentId: string }} ResultItem */
/**
 * @typedef {Appeal & Omit<Deduction, 'active' | 'appeal'> & {
 *   submissionId: string, studentId: string, source: string, mark: number,
 * }} AppealItem
 */
/** @template T @typedef {{ items: T[], nextCursor?: string }} PageOf */
/** @typedef {import('@/shared/api/client.js').ApiClient} ApiClient */

/** @param {string} labId */
const labPath = (labId) => `/labs/${encodeURIComponent(labId)}`;

/**
 * Safe to send again: a deduction can be appealed once, so a repeat is refused.
 * @param {ApiClient} api
 * @param {{ submissionId: string, verdictId: string, reason: string }} input
 * @returns {Promise<Appeal>}
 */
export function createAppeal(api, { submissionId, verdictId, reason }) {
  return api.request(
    'POST',
    `/submissions/${encodeURIComponent(submissionId)}/appeals`,
    { body: { verdictId, reason } },
  );
}

/**
 * @param {ApiClient} api
 * @param {string} labId
 * @param {{ status?: AppealStatus, cursor?: string }} query
 * @returns {Promise<PageOf<AppealItem> & { pendingCount: number }>} `pendingCount` is for
 *   the whole lab, whatever the query
 */
export function getAppeals(api, labId, query) {
  return api.request('GET', `${labPath(labId)}/appeals`, { query });
}

/**
 * @param {ApiClient} api
 * @param {{ labId: string, appealId: string, decision: 'accepted' | 'rejected', reason: string }} input
 * @returns {Promise<AppealItem>}
 */
export function decideAppeal(api, { labId, appealId, decision, reason }) {
  return api.request(
    'POST',
    `${labPath(labId)}/appeals/${encodeURIComponent(appealId)}/decision`,
    { body: { decision, reason } },
  );
}

/**
 * @param {ApiClient} api
 * @param {string} labId
 * @param {string} [cursor]
 * @returns {Promise<PageOf<ResultItem>>}
 */
export function getResults(api, labId, cursor) {
  return api.request('GET', `${labPath(labId)}/results`, { query: { cursor } });
}

/**
 * @param {ApiClient} api
 * @param {{ labId: string, submissionId: string, mark: number, reason: string, idempotencyKey: string }} input
 * @returns {Promise<ResultItem>}
 */
export function correctMark(
  api,
  { labId, submissionId, mark, reason, idempotencyKey },
) {
  return api.request(
    'POST',
    `${labPath(labId)}/results/${encodeURIComponent(submissionId)}/corrections`,
    { body: { mark, reason }, idempotencyKey },
  );
}

/** @param {string} labId */
export const resultsQueryKey = (labId) => ['labs', labId, 'results'];
/** @param {string} labId */
export const appealsQueryKey = (labId) => ['labs', labId, 'appeals'];
