/**
 * Records one structured log row and one root span per HTTP request once the response
 * finishes. Observability endpoints are skipped so polling the dashboard does not feed
 * itself.
 * @param {{
 *   observability: import('../modules/observability/service/observability.service.js').ObservabilityService,
 *   now?: () => Date,
 * }} deps
 * @returns {import('express').RequestHandler}
 */
export function createRequestLogging({
  observability,
  now = () => new Date(),
}) {
  return (req, res, next) => {
    res.on('finish', () => {
      const meta = /** @type {any} */ (req);
      const path = req.originalUrl.split('?')[0];
      if (path.startsWith('/observability')) return;
      // An event stream lasts minutes; as a request duration it would hide real latency.
      if (String(res.getHeader('content-type')).startsWith('text/event-stream'))
        return;

      const endedAt = now();
      const startedMs =
        typeof meta.requestStartedAt === 'number'
          ? meta.requestStartedAt
          : endedAt.getTime();
      const durationMs = Math.max(0, endedAt.getTime() - startedMs);
      const status = res.statusCode;
      const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
      const submissionId = res.locals.submissionId ?? null;
      const requestId = meta.id ?? null;
      const traceId = meta.traceId ?? null;
      const role = res.locals.user?.role;

      void observability.recordLog({
        time: endedAt.toISOString(),
        level,
        service: 'api',
        event: 'http.request',
        message: `${req.method} ${path} ${status}`,
        submissionId,
        requestId,
        traceId,
        fields: {
          method: req.method,
          path,
          status,
          durationMs,
          ...(role ? { role } : {}),
        },
      });

      if (meta.spanId && traceId) {
        void observability.recordSpan({
          id: meta.spanId,
          traceId,
          parentSpanId: meta.parentSpanId ?? null,
          name: 'http.request',
          service: 'api',
          submissionId,
          requestId,
          startedAt: new Date(startedMs).toISOString(),
          endedAt: endedAt.toISOString(),
          durationMs,
          status: status >= 500 ? 'error' : 'ok',
          attributes: { method: req.method, path, status },
        });
      }
    });
    next();
  };
}
