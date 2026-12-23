import { CheckCheck, Inbox } from 'lucide-react';
import { Skeleton } from '@/shared/ui/skeleton.jsx';

// The screens the review queue shows instead of a verdict: loading, empty, all decided.

export function QueueSkeleton() {
  return (
    <div className="grid flex-1 gap-6 p-6 lg:grid-cols-[23rem_1fr]">
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-96" />
    </div>
  );
}

export function EmptyQueue() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-20 text-center">
      <Inbox aria-hidden="true" className="size-10 text-ink-soft" />
      <h2 className="font-display text-2xl font-bold">No verdicts yet</h2>
      <p className="text-ink-soft">
        Verdicts land here after a submission is accepted and checked. Every
        violation and unsure verdict comes here, plus one pass in ten.
      </p>
    </div>
  );
}

export function AllDecided() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-20 text-center">
      <CheckCheck aria-hidden="true" className="size-10 text-mint-ink" />
      <h2 className="font-display text-2xl font-bold">
        Every verdict has a decision
      </h2>
      <p className="text-ink-soft">
        Check the totals, then publish the marks. You can still change a
        decision from the Decided list.
      </p>
    </div>
  );
}
