import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildTraceRows,
  describeSpan,
  formatMs,
  formatPercent,
  formatSeconds,
  formatUsd,
} from './observability.js';

/** @param {Partial<import('../api/observability.api.js').ObsSpan>} overrides */
function span(overrides) {
  return {
    id: overrides.id ?? 'span',
    traceId: 'a'.repeat(32),
    parentSpanId: overrides.parentSpanId ?? null,
    name: overrides.name ?? 'step',
    service: overrides.service ?? 'worker',
    submissionId: overrides.submissionId ?? 'sub-1',
    requestId: overrides.requestId ?? null,
    startedAt: overrides.startedAt ?? '2026-12-22T10:00:00.000Z',
    endedAt: overrides.endedAt ?? '2026-12-22T10:00:00.000Z',
    durationMs: overrides.durationMs ?? 0,
    status: overrides.status ?? 'ok',
    attributes: overrides.attributes ?? {},
  };
}

describe('observability formatters', () => {
  it('formats seconds, percent, usd and milliseconds with an empty fallback', () => {
    assert.equal(formatSeconds(null), '—');
    assert.equal(formatSeconds(1.234), '1.23s');
    assert.equal(formatPercent(0.5), '50%');
    assert.equal(formatPercent(null), '—');
    assert.equal(formatUsd(0), '$0');
    assert.equal(formatUsd(0.00002), '$0.00002');
    assert.equal(formatUsd(1.5), '$1.5');
    assert.equal(formatMs(250), '250ms');
    assert.equal(formatMs(1234), '1.23s');
  });
});

describe('buildTraceRows', () => {
  it('computes depth, offsets and bar widths from a flat span list', () => {
    const rows = buildTraceRows([
      span({ id: 'root', name: 'http.request', durationMs: 100 }),
      span({
        id: 'child',
        parentSpanId: 'root',
        name: 'queue.enqueue',
        startedAt: '2026-12-22T10:00:00.050Z',
        endedAt: '2026-12-22T10:00:00.070Z',
        durationMs: 20,
      }),
      span({
        id: 'grandchild',
        parentSpanId: 'child',
        name: 'judge.total',
        startedAt: '2026-12-22T10:00:00.050Z',
        endedAt: '2026-12-22T10:00:00.100Z',
        durationMs: 50,
      }),
    ]);
    assert.equal(rows.length, 3);
    assert.equal(rows[0].depth, 0);
    assert.equal(rows[1].depth, 1);
    assert.equal(rows[2].depth, 2);
    assert.equal(rows[1].offsetMs, 50);
    assert.equal(rows[0].widthPercent, 100);
    assert.ok(rows[1].leftPercent > 0 && rows[1].leftPercent < 100);
    assert.ok(rows[2].widthPercent >= 1);
  });

  it('handles empty input and a zero-duration trace', () => {
    assert.deepEqual(buildTraceRows([]), []);
    const rows = buildTraceRows([span({ id: 'only' })]);
    assert.equal(rows[0].widthPercent, 1);
    assert.equal(rows[0].leftPercent, 0);
  });
});

describe('describeSpan', () => {
  it('summarises model, http and save spans', () => {
    assert.equal(
      describeSpan(
        span({
          name: 'model.call',
          attributes: {
            model: 'ocg/deepseek-v4.1-flash',
            outcome: 'ok',
            inputTokens: 100,
            outputTokens: 20,
            costUsd: 0.00002,
          },
        }),
      ),
      'ocg/deepseek-v4.1-flash · ok · 100→20 tok · $0.00002',
    );
    assert.equal(
      describeSpan(
        span({
          name: 'http.request',
          attributes: {
            method: 'POST',
            path: '/labs/l/submissions',
            status: 202,
          },
        }),
      ),
      'POST /labs/l/submissions · 202',
    );
    assert.equal(
      describeSpan(
        span({
          name: 'judge.save',
          attributes: { verdicts: 2, unsure: 1 },
        }),
      ),
      '2 verdicts · 1 unsure',
    );
  });
});
