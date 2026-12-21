/** @typedef {import('../api/observability.api.js').ObsSpan} ObsSpan */

/**
 * @typedef {object} TraceRow
 * @property {ObsSpan} span
 * @property {number} depth
 * @property {number} offsetMs
 * @property {number} leftPercent
 * @property {number} widthPercent
 */

/**
 * @param {number | null | undefined} value
 * @param {string} [suffix]
 */
export function formatSeconds(value, suffix = 's') {
  if (value === null || value === undefined) return '—';
  return `${Number(value).toFixed(2)}${suffix}`;
}

/** @param {number | null | undefined} value */
export function formatPercent(value) {
  if (value === null || value === undefined) return '—';
  return `${Math.round(Number(value) * 1000) / 10}%`;
}

/** @param {number | null | undefined} value */
export function formatUsd(value) {
  if (value === null || value === undefined) return '—';
  if (Number(value) === 0) return '$0';
  return `$${Number(value).toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}`;
}

/** @param {number | null | undefined} value */
export function formatMs(value) {
  if (value === null || value === undefined) return '—';
  if (value < 1000) return `${Math.round(value)}ms`;
  return `${(value / 1000).toFixed(2)}s`;
}

/**
 * Turns the flat span list into waterfall rows: depth from parent links and offsets
 * relative to the first span.
 * @param {ObsSpan[]} spans
 * @returns {TraceRow[]}
 */
export function buildTraceRows(spans) {
  if (spans.length === 0) return [];
  const sorted = [...spans].sort(
    (a, b) =>
      a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id),
  );
  const byId = new Map(sorted.map((span) => [span.id, span]));
  const startMs = Math.min(...sorted.map((s) => Date.parse(s.startedAt)));
  const endMs = Math.max(...sorted.map((s) => Date.parse(s.endedAt)));
  const total = Math.max(1, endMs - startMs);

  return sorted.map((span) => {
    let depth = 0;
    let cursor = span.parentSpanId;
    const seen = new Set([span.id]);
    while (cursor && byId.has(cursor) && !seen.has(cursor)) {
      seen.add(cursor);
      cursor = byId.get(cursor)?.parentSpanId ?? null;
      depth = Math.min(depth + 1, 8);
    }
    const started = Date.parse(span.startedAt);
    const offsetMs = Math.max(0, started - startMs);
    const leftPercent = Math.min(99, (offsetMs / total) * 100);
    const rawWidth = (Math.max(0, span.durationMs) / total) * 100;
    const widthPercent = Math.max(1, Math.min(100 - leftPercent, rawWidth));
    return { span, depth, offsetMs, leftPercent, widthPercent };
  });
}

/**
 * Short human summary of a span's attributes.
 * @param {ObsSpan} span
 * @returns {string}
 */
export function describeSpan(span) {
  const a = span.attributes;
  if (span.name === 'model.call') {
    return [
      String(a.model ?? 'model'),
      String(a.outcome ?? 'unknown'),
      `${Number(a.inputTokens ?? 0)}→${Number(a.outputTokens ?? 0)} tok`,
      formatUsd(/** @type {number} */ (a.costUsd ?? 0)),
    ].join(' · ');
  }
  if (span.name === 'http.request') {
    return `${String(a.method ?? '')} ${String(a.path ?? '')} · ${String(a.status ?? '')}`;
  }
  if (span.name === 'judge.sandbox') {
    return `${String(a.tests ?? 0)} test(s) · accepted=${String(a.accepted)}`;
  }
  if (span.name === 'judge.hard-rules') {
    return `${String(a.constraints ?? 0)} constraints · ${String(a.hardDecided ?? 0)} decided by hard rules`;
  }
  if (span.name === 'judge.save') {
    return `${String(a.verdicts ?? 0)} verdicts · ${String(a.unsure ?? 0)} unsure`;
  }
  if (span.name === 'queue.enqueue') {
    return `lab ${String(a.labId ?? '')}`;
  }
  const json = JSON.stringify(a ?? {});
  return json.length > 120 ? `${json.slice(0, 117)}…` : json;
}
