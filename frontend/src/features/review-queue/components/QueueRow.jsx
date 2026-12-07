import { cn } from 'cn';
import { CheckCheck } from 'lucide-react';
import { VerdictTag } from '@/shared/components/VerdictTag.jsx';

/** @typedef {import('../api/review-queue.api.js').ReviewItem} ReviewItem */

/** One verdict in the queue list: student, constraint, and the checker's or TA's verdict. */
/**
 * @param {{ item: ReviewItem, active: boolean, onSelect: () => void }} props
 */
export function QueueRow({ item, active, onSelect }) {
  return (
    <button
      id={`verdict-${item.id}`}
      type="button"
      aria-current={active ? 'true' : undefined}
      onClick={onSelect}
      className={cn(
        'flex w-full cursor-pointer flex-col gap-1.5 rounded-xl border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-wash',
        active && 'border-grape/30 bg-grape-soft hover:bg-grape-soft',
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[13px] font-medium">
          {item.studentId}
        </span>
        <span className="rounded-md bg-ink/5 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-soft">
          {item.constraintId.toUpperCase()}
        </span>
      </span>
      <span className="line-clamp-1 text-sm text-ink-soft">
        {item.constraint}
      </span>
      <span className="flex items-center gap-2 text-xs">
        {item.decision ? (
          <>
            <CheckCheck aria-hidden="true" className="size-4 text-grape" />
            <span className="font-semibold">Decided</span>
            <VerdictTag verdict={item.decision.verdict} size="sm" />
          </>
        ) : (
          <>
            <span className="text-ink-soft">Checker says</span>
            <VerdictTag verdict={item.proposal.verdict} size="sm" />
          </>
        )}
      </span>
    </button>
  );
}
