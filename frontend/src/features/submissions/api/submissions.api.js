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
 * @property {boolean} [accepted] every test passed; present once the tests have run
 * @property {number} [deduction] present only after the lab is published
 * @property {import('@/features/appeals/api/appeals.api.js').Result} [result] same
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
 * @param {AbortSignal} [signal]
 * @returns {Promise<Submission>}
 */
export function getSubmission(api, submissionId, signal) {
  return api.request(
    'GET',
    `/submissions/${encodeURIComponent(submissionId)}`,
    { signal },
  );
}

/**
 * The same view as `getSubmission`, sent at once and then on every change.
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {string} submissionId
 * @param {{ signal: AbortSignal, onSubmission: (submission: Submission) => void }} options
 * @returns {Promise<void>} resolves when the server ends the stream
 */
export function streamSubmission(api, submissionId, { signal, onSubmission }) {
  return api.stream(`/submissions/${encodeURIComponent(submissionId)}/events`, {
    signal,
    onEvent: ({ event, data }) => {
      if (event === 'submission') onSubmission(JSON.parse(data));
    },
  });
}

/**
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {string} labId
 * @returns {Promise<{ items: Array<Pick<Submission, 'id' | 'status' | 'createdAt'>>, nextCursor?: string }>}
 *   the student's own, newest first
 */
export function getMySubmissions(api, labId) {
  return api.request(
    'GET',
    `/labs/${encodeURIComponent(labId)}/submissions/mine`,
  );
}

/** @param {string} submissionId */
export const submissionQueryKey = (submissionId) => [
  'submissions',
  submissionId,
];
