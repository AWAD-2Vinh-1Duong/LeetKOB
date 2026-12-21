import { randomBytes } from 'node:crypto';

// W3C Trace Context helpers. Ids are lowercase hex: 32 chars for a trace, 16 for a span.
const TRACEPARENT = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/;

/** @returns {string} a fresh 32-char trace id */
export function randomTraceId() {
  return randomBytes(16).toString('hex');
}

/** @returns {string} a fresh 16-char span id */
export function randomSpanId() {
  return randomBytes(8).toString('hex');
}

/**
 * Reads a W3C `traceparent` header. Malformed values and all-zero ids are ignored.
 * @param {string | undefined | null} header
 * @returns {{ traceId: string, spanId: string, flags: string } | null}
 */
export function parseTraceparent(header) {
  if (typeof header !== 'string') return null;
  const match = TRACEPARENT.exec(header.trim());
  if (!match) return null;
  if (/^0+$/.test(match[1]) || /^0+$/.test(match[2])) return null;
  return { traceId: match[1], spanId: match[2], flags: match[3] };
}

/**
 * @param {string} traceId
 * @param {string} spanId
 * @param {string} [flags]
 */
export function buildTraceparent(traceId, spanId, flags = '01') {
  return `00-${traceId}-${spanId}-${flags}`;
}

/**
 * The trace id stored on a judge job, or null when the job has no valid traceparent.
 * @param {string | undefined | null} traceparent
 * @returns {string | null}
 */
export function traceIdFromTraceparent(traceparent) {
  return parseTraceparent(traceparent)?.traceId ?? null;
}

/**
 * Builds the trace context of an incoming HTTP request. A valid caller traceparent keeps
 * its trace id and becomes the parent; anything else starts a new trace.
 * @param {string | undefined | null} incomingTraceparent
 */
export function createRequestTrace(incomingTraceparent) {
  const incoming = parseTraceparent(incomingTraceparent);
  const traceId = incoming?.traceId ?? randomTraceId();
  const spanId = randomSpanId();
  return {
    traceId,
    spanId,
    parentSpanId: incoming?.spanId ?? null,
    traceparent: buildTraceparent(traceId, spanId, incoming?.flags ?? '01'),
  };
}
