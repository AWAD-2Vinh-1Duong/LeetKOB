/** @typedef {import('../api/submissions.api.js').SubmissionStatus} SubmissionStatus */

const FINAL = new Set(['judged', 'failed']);

/** @param {SubmissionStatus | undefined} status */
export function isFinalStatus(status) {
  return status !== undefined && FINAL.has(status);
}

/**
 * How often to poll GET /submissions/{id}. The API has no push channel yet, and
 * EventSource cannot send the bearer header, so polling stops at a final status.
 * @param {SubmissionStatus | undefined} status
 * @returns {number | false} milliseconds, or false to stop
 */
export function pollInterval(status) {
  return isFinalStatus(status) ? false : 1500;
}
