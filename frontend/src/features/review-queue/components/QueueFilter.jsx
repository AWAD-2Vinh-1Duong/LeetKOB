import { cn } from 'cn';

/** @typedef {import('../lib/review-state.js').QueueFilter} QueueFilter */

/** @type {Array<{ value: QueueFilter, label: string }>} */
const FILTERS = [
  { value: 'todo', label: 'To decide' },
  { value: 'done', label: 'Decided' },
  { value: 'all', label: 'All' },
];

/**
 * Segmented control above the queue list, with the count of each filter.
 * @param {{
 *   value: QueueFilter,
 *   counts: Record<QueueFilter, number>,
 *   onChange: (value: QueueFilter) => void,
 * }} props
 */
export function QueueFilter({ value, counts, onChange }) {
  return (
    <div
      role="group"
      aria-label="Show"
      className="m-4 grid grid-cols-3 rounded-xl bg-wash p-1"
    >
      {FILTERS.map((f) => (
        <button
          key={f.value}
          type="button"
          aria-pressed={value === f.value}
          onClick={() => onChange(f.value)}
          className={cn(
            'cursor-pointer rounded-lg px-2 py-1.5 text-sm font-semibold text-ink-soft transition-colors hover:text-ink',
            value === f.value && 'bg-card text-ink shadow-sm',
          )}
        >
          {f.label}{' '}
          <span className="font-mono text-xs tabular-nums opacity-70">
            {counts[f.value]}
          </span>
        </button>
      ))}
    </div>
  );
}
