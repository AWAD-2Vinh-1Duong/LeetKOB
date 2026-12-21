import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTraceparent,
  createRequestTrace,
  parseTraceparent,
  traceIdFromTraceparent,
} from '../../src/shared/trace.js';
import {
  msToSeconds,
  percentile,
  round,
} from '../../src/modules/observability/service/observability-metrics.js';
import {
  isForbiddenLogKey,
  sanitizeFields,
  sanitizeLogText,
} from '../../src/modules/observability/service/log-redaction.js';

describe('W3C trace context helpers', () => {
  test('a request without traceparent starts a valid new trace', () => {
    const trace = createRequestTrace(undefined);
    assert.match(trace.traceId, /^[0-9a-f]{32}$/);
    assert.match(trace.spanId, /^[0-9a-f]{16}$/);
    assert.equal(trace.parentSpanId, null);
    assert.equal(
      trace.traceparent,
      buildTraceparent(trace.traceId, trace.spanId),
    );
    assert.match(trace.traceparent, /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
  });

  test('a valid incoming traceparent keeps its trace id as parent', () => {
    const traceId = '4bf92f3577b34da6a3ce929d0e0e4736';
    const parentSpanId = '00f067aa0ba902b7';
    const trace = createRequestTrace(`00-${traceId}-${parentSpanId}-01`);
    assert.equal(trace.traceId, traceId);
    assert.equal(trace.parentSpanId, parentSpanId);
    assert.notEqual(trace.spanId, parentSpanId);
    assert.equal(traceIdFromTraceparent(trace.traceparent), traceId);
  });

  test('malformed and all-zero traceparents are ignored', () => {
    assert.equal(parseTraceparent(undefined), null);
    assert.equal(parseTraceparent('garbage'), null);
    assert.equal(
      parseTraceparent(`00-${'0'.repeat(32)}-${'1'.repeat(16)}-01`),
      null,
    );
    const fallback = createRequestTrace('not-a-traceparent');
    assert.match(fallback.traceId, /^[0-9a-f]{32}$/);
    assert.equal(fallback.parentSpanId, null);
  });
});

describe('metric helpers', () => {
  test('percentile uses nearest-rank and handles empty lists', () => {
    assert.equal(percentile([], 0.95), null);
    assert.equal(percentile([10], 0.5), 10);
    assert.equal(percentile([1, 2, 3, 4, 5], 0.5), 3);
    assert.equal(percentile([1, 2, 3, 4, 5], 0.95), 5);
  });

  test('round and msToSeconds round to three decimals', () => {
    assert.equal(round(1.23456), 1.235);
    assert.equal(msToSeconds(1234), 1.234);
    assert.equal(msToSeconds(null), null);
  });
});

describe('log redaction guardrail', () => {
  test('forbidden field names are dropped but token counts are kept', () => {
    for (const key of [
      'apiKey',
      'llm_api_key',
      'authorization',
      'password',
      'jwtSecret',
      'prompt',
      'source',
      'email',
      'studentName',
      'mssv',
    ]) {
      assert.equal(isForbiddenLogKey(key), true, key);
    }
    for (const key of [
      'inputTokens',
      'outputTokens',
      'costUsd',
      'latencyMs',
      'model',
    ]) {
      assert.equal(isForbiddenLogKey(key), false, key);
    }
  });

  test('sanitizeFields drops secrets and redacts emails in values', () => {
    const clean = sanitizeFields({
      apiKey: 'sk-live-secret',
      authorization: 'Bearer secret',
      prompt: 'full prompt',
      source: 'int main() {}',
      email: 's1@student.hcmus.edu.vn',
      studentName: 'Nguyen Van A',
      mssv: '23120190',
      inputTokens: 12,
      note: 'contact s1@student.hcmus.edu.vn now',
      nested: { email: 'x@y.zz', ok: 1 },
    });
    assert.equal(clean.apiKey, undefined);
    assert.equal(clean.authorization, undefined);
    assert.equal(clean.prompt, undefined);
    assert.equal(clean.source, undefined);
    assert.equal(clean.email, undefined);
    assert.equal(clean.studentName, undefined);
    assert.equal(clean.mssv, undefined);
    assert.equal(clean.inputTokens, 12);
    assert.equal(clean.note, 'contact [redacted-email] now');
    assert.deepEqual(clean.nested, { ok: 1 });
    const serialized = JSON.stringify(clean);
    assert.ok(!serialized.includes('sk-live-secret'));
    assert.ok(!serialized.includes('23120190'));
  });

  test('sanitizeLogText truncates long strings', () => {
    assert.equal(sanitizeLogText('a'.repeat(400)).length, 300);
  });
});
