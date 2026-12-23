/**
 * POST /labs/{labId}/publish (publish-lab.md). Refused with 409 review-pending while any
 * selected verdict has no TA decision.
 * @param {import('@/shared/api/client.js').ApiClient} api
 * @param {{ labId: string, idempotencyKey: string }} input
 * @returns {Promise<{ labId: string, publishedAt: string }>}
 */
export function publishLab(api, { labId, idempotencyKey }) {
  return api.request('POST', `/labs/${encodeURIComponent(labId)}/publish`, {
    idempotencyKey,
  });
}
