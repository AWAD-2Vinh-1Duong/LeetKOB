// Lab endpoints (labs-and-submission-status.md sections 1 and 2).

/**
 * @typedef {object} Constraint
 * @property {string} id `c1`, `c2`, … assigned by the server
 * @property {string} text
 * @property {number} deduction set by the TA, never by a model
 */

/**
 * @typedef {object} Lab
 * @property {string} id
 * @property {string} classId
 * @property {string} title
 * @property {string} statement
 * @property {Constraint[]} constraints
 * @property {string} deadline ISO 8601
 * @property {Array<{ input: string, expectedOutput: string }>} [tests] staff only
 */

/**
 * @typedef {object} NewLab
 * @property {string} classId
 * @property {string} title
 * @property {string} statement
 * @property {Array<{ input: string, expectedOutput: string }>} tests
 * @property {Array<{ text: string, deduction: number }>} constraints
 * @property {string} deadline
 */

/**
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {string} labId
 * @returns {Promise<Lab>}
 */
export function getLab(api, labId) {
  return api.request('GET', `/labs/${encodeURIComponent(labId)}`);
}

/**
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {NewLab} lab
 * @returns {Promise<Lab>}
 */
export function createLab(api, lab) {
  return api.request('POST', '/labs', { body: lab });
}

/** @param {string} labId */
export const labQueryKey = (labId) => ['labs', labId];
