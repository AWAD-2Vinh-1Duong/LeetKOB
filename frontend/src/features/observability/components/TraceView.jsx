import { cn } from 'cn';
import {
  buildTraceRows,
  describeSpan,
  formatMs,
  formatSeconds,
} from '../lib/observability.js';

/**
 * @param {{ trace: import('../api/observability.api.js').SubmissionTrace }} props
 */
export function TraceView({ trace }) {
  if (!trace.traceId) {
    return (
      <p className="text-sm text-ink-soft">
        No spans recorded for this submission yet. Submit a solution and wait
        for the worker to claim it.
      </p>
    );
  }
  const rows = buildTraceRows(trace.spans);
  return (
    <div className="flex flex-col gap-4">
      <p className="font-mono text-xs break-all text-ink-soft">
        trace {trace.traceId} · {trace.spans.length} spans ·{' '}
        {formatSeconds(trace.durationMs / 1000)} total
      </p>
      <ol className="flex flex-col gap-2">
        {rows.map((row) => (
          <li
            key={row.span.id}
            className="rounded-xl border border-line bg-paper px-3 py-2.5"
            style={{ marginLeft: `${row.depth * 14}px` }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="flex items-baseline gap-2">
                <span className="font-mono text-sm font-semibold">
                  {row.span.name}
                </span>
                <span className="font-mono text-[11px] text-ink-soft">
                  {row.span.service}
                </span>
                {row.span.status === 'error' && (
                  <span className="rounded-full bg-coral/20 px-2 py-0.5 font-mono text-[11px] font-bold text-coral-ink">
                    error
                  </span>
                )}
              </span>
              <span className="font-mono text-xs text-ink-soft">
                +{formatMs(row.offsetMs)} · {formatMs(row.span.durationMs)}
              </span>
            </div>
            <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-wash">
              <div
                className={cn(
                  'absolute top-0 h-full rounded-full',
                  row.span.status === 'error' ? 'bg-coral' : 'bg-grape',
                )}
                style={{
                  left: `${row.leftPercent}%`,
                  width: `${row.widthPercent}%`,
                }}
              />
            </div>
            <p className="mt-2 font-mono text-[11px] break-all text-ink-soft">
              {describeSpan(row.span)}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
