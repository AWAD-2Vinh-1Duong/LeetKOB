import { cn } from 'cn';

/**
 * "X of Y decided" with a bar that turns mint when every verdict is decided.
 * @param {{ done: number, total: number, loading: boolean }} props
 */
export function ReviewProgress({ done, total, loading }) {
  const progress = total === 0 ? 0 : done / total;
  return (
    <div className="w-56">
      <p className="flex justify-between text-sm">
        <span className="font-semibold">
          {done} of {total} decided
        </span>
        {loading && <span className="text-ink-soft">loading…</span>}
      </p>
      <div
        role="progressbar"
        aria-label="Verdicts decided"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-wash"
      >
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-500',
            progress === 1 ? 'bg-mint' : 'bg-grape',
          )}
          style={{ width: `${progress * 100}%` }}
        />
      </div>
    </div>
  );
}
