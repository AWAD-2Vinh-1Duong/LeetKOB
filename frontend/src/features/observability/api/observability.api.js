// Observability endpoints (docs/contract/observability.md).

/**
 * @typedef {object} ObsLog
 * @property {string} id
 * @property {string} time
 * @property {'debug' | 'info' | 'warn' | 'error'} level
 * @property {string} service
 * @property {string} event
 * @property {string} message
 * @property {string | null} submissionId
 * @property {string | null} requestId
 * @property {string | null} traceId
 * @property {Record<string, unknown>} fields
 */

/**
 * @typedef {object} ObsSpan
 * @property {string} id
 * @property {string} traceId
 * @property {string | null} parentSpanId
 * @property {string} name
 * @property {string} service
 * @property {string | null} submissionId
 * @property {string | null} requestId
 * @property {string} startedAt
 * @property {string} endedAt
 * @property {number} durationMs
 * @property {'ok' | 'error'} status
 * @property {Record<string, unknown>} attributes
 */

/**
 * @typedef {object} SubmissionTrace
 * @property {string} submissionId
 * @property {string | null} traceId
 * @property {string | null} startedAt
 * @property {number} durationMs
 * @property {ObsSpan[]} spans
 */

/**
 * @typedef {object} ObsAlert
 * @property {string} id
 * @property {string} rule
 * @property {string} firedAt
 * @property {number} value
 * @property {number} threshold
 * @property {string} message
 */

/**
 * @typedef {object} Overview
 * @property {string} generatedAt
 * @property {{ requestsMinutes: number, historyHours: number }} windows
 * @property {{ total: number, perMinute: number, clientErrors: number, serverErrors: number }} requests
 * @property {{ depth: number, oldestAgeSeconds: number }} queue
 * @property {{ count: number, p50Seconds: number | null, p95Seconds: number | null }} judge
 * @property {{ count: number, errors: number, timeouts: number, p50Seconds: number | null, p95Seconds: number | null }} model
 * @property {{ total: number, unsure: number, share: number | null }} unsure
 * @property {{ totalUsd: number, maxLabUsd: number, capPerLabUsd: number | null, overCap: boolean }} spend
 * @property {{
 *   id: string,
 *   description: string,
 *   target: number,
 *   thresholdSeconds: number,
 *   samples: number,
 *   withinThreshold: number,
 *   attainment: number | null,
 *   met: boolean | null,
 * }} slo
 * @property {{
 *   rule: string,
 *   description: string,
 *   thresholdSeconds: number,
 *   comparison: string,
 *   breached: boolean,
 *   lastFiredAt: string | null,
 *   history: ObsAlert[],
 * }} alert
 * @property {{
 *   rule: string,
 *   windowMinutes: number,
 *   threshold: number,
 *   calls: number,
 *   failures: number,
 *   rate: number | null,
 *   breached: boolean,
 *   lastFiredAt: string | null,
 *   history: ObsAlert[]
 * }} [modelAlert]
 */

/**
 * @typedef {object} LogFilters
 * @property {string} [submissionId]
 * @property {string} [requestId]
 * @property {string} [traceId]
 * @property {'debug' | 'info' | 'warn' | 'error'} [level]
 * @property {string} [limit]
 */

/** @param {import('@/shared/api/client.js').ApiClient} api */
export function getObservabilityOverview(api) {
  return api.request('GET', '/observability/overview');
}

/**
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {LogFilters} [filters]
 * @returns {Promise<{ items: ObsLog[] }>}
 */
export function getObservabilityLogs(api, filters = {}) {
  return api.request('GET', '/observability/logs', { query: filters });
}

/**
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {string} submissionId
 * @returns {Promise<SubmissionTrace>}
 */
export function getSubmissionTrace(api, submissionId) {
  return api.request(
    'GET',
    `/observability/submissions/${encodeURIComponent(submissionId)}/trace`,
  );
}

export const overviewQueryKey = ['observability', 'overview'];
