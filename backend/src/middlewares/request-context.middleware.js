import { randomUUID } from 'node:crypto';
import { createRequestTrace } from '../shared/trace.js';

/**
 * Gives every request an id (the caller's `x-request-id`, or a new one), a W3C trace
 * context (continuing a valid caller `traceparent`, or starting a new trace), echoes the
 * request id and puts a logger carrying both on `req.log`.
 * @param {{ logger: import('pino').Logger, now?: () => Date }} deps
 * @returns {import('express').RequestHandler}
 */
export function createRequestContext({ logger, now = () => new Date() }) {
  return (req, res, next) => {
    const rawId = req.headers['x-request-id'] || randomUUID();
    // request_id columns are VARCHAR(255); clamp caller-supplied ids before storing/echoing.
    const reqId = String(Array.isArray(rawId) ? rawId[0] : rawId).slice(0, 255);
    const rawTraceparent = req.headers.traceparent;
    const trace = createRequestTrace(
      Array.isArray(rawTraceparent) ? rawTraceparent[0] : rawTraceparent,
    );
    /** @type {any} */ (req).id = reqId;
    /** @type {any} */ (req).requestId = reqId;
    /** @type {any} */ (req).traceId = trace.traceId;
    /** @type {any} */ (req).spanId = trace.spanId;
    /** @type {any} */ (req).parentSpanId = trace.parentSpanId;
    /** @type {any} */ (req).traceparent = trace.traceparent;
    /** @type {any} */ (req).requestStartedAt = now().getTime();
    /** @type {any} */ (req).log = logger.child({
      reqId,
      requestId: reqId,
      traceId: trace.traceId,
      service: 'api',
    });
    res.setHeader('x-request-id', reqId);
    next();
  };
}
