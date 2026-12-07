// Submission endpoints (post-labs-submissions.md, labs-and-submission-status.md section 3).

/** @typedef {'queued' | 'compiling' | 'running' | 'judged' | 'failed'} SubmissionStatus */

/**
 * @typedef {object} Submission
 * @property {string} id
 * @property {string} labId
 * @property {string} studentId
 * @property {'cpp'} language
 * @property {SubmissionStatus} status
 * @property {string} createdAt
 * @property {number} [deduction] present only after the lab is published
 */

/**
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {{ labId: string, source: string, idempotencyKey: string }} input
 * @returns {Promise<Submission>}
 */
export function submitSolution(api, { labId, source, idempotencyKey }) {
  return api.request('POST', `/labs/${encodeURIComponent(labId)}/submissions`, {
    body: { language: 'cpp', source },
    idempotencyKey,
  });
}

/**
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {string} submissionId
 * @returns {Promise<Submission>}
 */
export function getSubmission(api, submissionId) {
  return api.request('GET', `/submissions/${encodeURIComponent(submissionId)}`);
}

/** @param {string} submissionId */
export const submissionQueryKey = (submissionId) => [
  'submissions',
  submissionId,
];
