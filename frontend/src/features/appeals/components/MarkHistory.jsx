import { formatDateTime } from '@/shared/lib/time.js';

/** @param {{ changes: import('../api/appeals.api.js').MarkChange[] }} props */
export function MarkHistory({ changes }) {
  if (changes.length === 0) return null;
  return (
    <section aria-label="Mark changes" className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-ink-soft">Mark changes</h3>
      <ol className="flex flex-col gap-2">
        {changes.map((c) => (
          <li
            key={`${c.changedAt}-${c.newMark}`}
            className="rounded-xl border border-line px-3.5 py-2.5 text-sm"
          >
            <p className="flex flex-wrap items-baseline gap-x-2">
              <strong className="tabular-nums">
                {c.oldMark} → {c.newMark}
              </strong>
              <span className="text-ink-soft">
                {c.kind === 'appeal' ? 'appeal accepted' : 'corrected'} by{' '}
                {c.changedBy} · {formatDateTime(c.changedAt)}
              </span>
            </p>
            <p className="mt-1 break-words whitespace-pre-wrap">{c.reason}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
