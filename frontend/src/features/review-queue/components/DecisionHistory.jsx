import { useInfiniteQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { useApi } from '@/features/auth/context/session-context.js';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { VerdictTag } from '@/shared/components/VerdictTag.jsx';
import { formatDateTime } from '@/shared/lib/time.js';
import { Button } from '@/shared/ui/button.jsx';
import {
  decisionHistoryKey,
  getDecisionHistory,
} from '../api/review-queue.api.js';

/**
 * Who changed the decision on a verdict, when, from what and to what. Newest first.
 * @param {{ labId: string, verdictId: string }} props
 */
export function DecisionHistory({ labId, verdictId }) {
  const api = useApi();
  const history = useInfiniteQuery({
    queryKey: decisionHistoryKey(labId, verdictId),
    queryFn: ({ pageParam }) =>
      getDecisionHistory(api, labId, verdictId, pageParam),
    initialPageParam: /** @type {string | undefined} */ (undefined),
    getNextPageParam: (page) => page.nextCursor,
  });
  if (history.isError) return <ProblemNotice error={history.error} />;
  const changes = history.data?.pages.flatMap((page) => page.items) ?? [];
  if (changes.length === 0) return null;

  return (
    <section aria-label="Decision history" className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-ink-soft">Decision history</h3>
      <ol className="flex flex-col gap-2">
        {changes.map((c) => (
          <li
            key={c.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line px-3.5 py-2.5 text-sm"
          >
            <span className="flex items-center gap-1.5">
              <VerdictTag verdict={c.oldVerdict} size="sm" />
              <ArrowRight aria-hidden="true" className="size-4 text-ink-soft" />
              <span className="sr-only">changed to</span>
              <VerdictTag verdict={c.newVerdict} size="sm" />
            </span>
            {c.newEvidence.length > 0 && (
              <span className="font-mono text-xs">
                {c.newEvidence.length === 1 ? 'line ' : 'lines '}
                {c.newEvidence.map((e) => e.line).join(', ')}
              </span>
            )}
            <span className="text-ink-soft">
              by {c.changedBy} · {formatDateTime(c.changedAt)}
            </span>
          </li>
        ))}
      </ol>
      {history.hasNextPage && (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => history.fetchNextPage()}
          disabled={history.isFetchingNextPage}
        >
          Show older changes
        </Button>
      )}
    </section>
  );
}
