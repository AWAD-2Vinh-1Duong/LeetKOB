// Review queue endpoints (review-queue.md).

/** @typedef {{ line: number, text: string }} EvidenceLine */

/**
 * @typedef {object} ReviewItem
 * @property {string} id verdict id
 * @property {string} submissionId
 * @property {string} studentId
 * @property {string} source the whole submitted code
 * @property {string} constraintId
 * @property {string} constraint
 * @property {number} deduction set by the TA on the lab
 * @property {{ verdict: 'pass' | 'violation' | 'unsure', evidence: EvidenceLine[], reason?: string }} proposal
 * @property {null | { verdict: 'pass' | 'violation', evidence: EvidenceLine[], deduction: number, reviewedBy: string, reviewedAt: string }} decision
 */

/**
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {string} labId
 * @param {string} [cursor]
 * @returns {Promise<{ items: ReviewItem[], nextCursor?: string }>}
 */
export function getReviewQueue(api, labId, cursor) {
  return api.request('GET', `/labs/${encodeURIComponent(labId)}/review-queue`, {
    query: { cursor },
  });
}

/**
 * PUT is a replace, so repeating it is safe and needs no Idempotency-Key.
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {{ labId: string, verdictId: string, verdict: 'pass' | 'violation', evidenceLines: number[] }} input
 * @returns {Promise<ReviewItem>}
 */
export function decideVerdict(
  api,
  { labId, verdictId, verdict, evidenceLines },
) {
  return api.request(
    'PUT',
    `/labs/${encodeURIComponent(labId)}/review-queue/${encodeURIComponent(verdictId)}`,
    { body: { verdict, evidenceLines } },
  );
}

/**
 * One change of the decision on a verdict. For the first one the old side is the proposal.
 * @typedef {object} DecisionChange
 * @property {string} id
 * @property {'pass' | 'violation' | 'unsure'} oldVerdict
 * @property {EvidenceLine[]} oldEvidence
 * @property {'pass' | 'violation'} newVerdict
 * @property {EvidenceLine[]} newEvidence
 * @property {string} changedBy
 * @property {string} changedAt
 */

/**
 * Newest change first.
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {string} labId
 * @param {string} verdictId
 * @param {string} [cursor]
 * @returns {Promise<{ items: DecisionChange[], nextCursor?: string }>}
 */
export function getDecisionHistory(api, labId, verdictId, cursor) {
  return api.request(
    'GET',
    `/labs/${encodeURIComponent(labId)}/review-queue/${encodeURIComponent(verdictId)}/history`,
    { query: { cursor } },
  );
}

/** @param {string} labId @param {string} verdictId */
export const decisionHistoryKey = (labId, verdictId) => [
  'labs',
  labId,
  'decision-history',
  verdictId,
];

/** @param {string} labId */
export const reviewQueueKey = (labId) => ['labs', labId, 'review-queue'];
