import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useApi } from '@/features/auth/context/session-context.js';
import { getLab, labQueryKey } from '@/features/labs/api/labs.api.js';
import { useResults } from '@/features/appeals/hooks/use-results.js';
import { PublishButton } from '@/features/publish/components/PublishButton.jsx';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { Kbd } from '@/shared/ui/kbd.jsx';
import {
  decideVerdict,
  decisionHistoryKey,
  getReviewQueue,
  reviewQueueKey,
} from '../api/review-queue.api.js';
import {
  applyFilter,
  countByFilter,
  initialEvidence,
  nextUndecided,
  replaceItem,
  stepSelection,
  toggleLine,
} from '../lib/review-state.js';
import { QueueFilter } from '../components/QueueFilter.jsx';
import { QueueRow } from '../components/QueueRow.jsx';
import {
  AllDecided,
  EmptyQueue,
  QueueSkeleton,
} from '../components/QueueStates.jsx';
import { ReviewProgress } from '../components/ReviewProgress.jsx';
import { VerdictDetail } from '../components/VerdictDetail.jsx';
import { useQueueUrl } from '../hooks/use-queue-url.js';
import { useReviewKeys } from '../hooks/use-review-keys.js';

/** @typedef {import('../api/review-queue.api.js').ReviewItem} ReviewItem */

export function ReviewQueuePage() {
  const { labId = '' } = useParams();
  const api = useApi();
  const queryClient = useQueryClient();

  const lab = useQuery({
    queryKey: labQueryKey(labId),
    queryFn: () => getLab(api, labId),
  });
  const queue = useInfiniteQuery({
    queryKey: reviewQueueKey(labId),
    queryFn: ({ pageParam }) => getReviewQueue(api, labId, pageParam),
    initialPageParam: /** @type {string | undefined} */ (undefined),
    getNextPageParam: (page) => page.nextCursor,
  });

  // 409 lab-not-published until the lab is published.
  const results = useResults(labId);

  // Publishing needs every verdict decided, so the screen loads the whole queue.
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = queue;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const items = useMemo(
    () => queue.data?.pages.flatMap((page) => page.items) ?? [],
    [queue.data],
  );
  const counts = countByFilter(items);
  const { filter, chosenId, setFilter, setChosenId } = useQueueUrl();
  const visible = applyFilter(items, filter);
  const selected =
    visible.find((item) => item.id === chosenId) ?? visible[0] ?? null;

  /** Evidence lines the TA has picked, per verdict id. */
  const [picks, setPicks] = useState(
    /** @type {Record<string, number[]>} */ ({}),
  );
  const picked = selected
    ? (picks[selected.id] ?? initialEvidence(selected))
    : [];

  const decide = useMutation({
    /** @param {{ item: ReviewItem, verdict: 'pass' | 'violation', lines: number[] }} input */
    mutationFn: ({ item, verdict, lines }) =>
      decideVerdict(api, {
        labId,
        verdictId: item.id,
        verdict,
        evidenceLines: verdict === 'pass' ? [] : lines,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(reviewQueueKey(labId), (data) =>
        replaceItem(/** @type {any} */ (data), updated),
      );
      queryClient.invalidateQueries({
        queryKey: decisionHistoryKey(labId, updated.id),
      });
      const after = items.map((item) =>
        item.id === updated.id ? updated : item,
      );
      setChosenId(nextUndecided(after, updated.id) ?? updated.id);
    },
  });

  /** @param {'pass' | 'violation'} verdict */
  function decideSelected(verdict) {
    if (!selected || decide.isPending) return;
    if (verdict === 'violation' && picked.length === 0) return;
    decide.mutate({ item: selected, verdict, lines: picked });
  }

  useReviewKeys({
    onMove: (step) => {
      const id = stepSelection(visible, selected?.id ?? null, step);
      setChosenId(id);
      if (id) document.getElementById(`verdict-${id}`)?.focus();
    },
    onDecide: decideSelected,
  });

  const allLoaded = queue.isSuccess && !queue.hasNextPage;

  return (
    <div className="flex min-h-[calc(100svh-4rem)] flex-col lg:h-[calc(100svh-4rem)]">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-line bg-card/70 px-5 py-5 sm:px-8">
        <div className="min-w-0">
          <Link
            to={`/labs/${encodeURIComponent(labId)}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-grape"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {lab.data?.title ?? 'Back to the lab'}
          </Link>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Review queue
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <ReviewProgress
            done={counts.done}
            total={counts.all}
            loading={!allLoaded && queue.isSuccess}
          />
          <PublishButton
            labId={labId}
            items={items}
            ready={allLoaded && counts.todo === 0}
            deadline={lab.data?.deadline}
            publishedAt={results.data?.pages[0].items[0]?.publishedAt}
          />
        </div>
      </header>

      {queue.isPending ? (
        <QueueSkeleton />
      ) : queue.isError ? (
        <div className="p-8">
          <ProblemNotice error={queue.error} />
        </div>
      ) : items.length === 0 ? (
        <EmptyQueue />
      ) : (
        <div className="grid min-h-0 flex-1 lg:grid-cols-[23rem_1fr]">
          <aside className="flex min-h-0 flex-col border-b border-line lg:border-r lg:border-b-0">
            <QueueFilter value={filter} counts={counts} onChange={setFilter} />
            <nav
              aria-label="Verdicts"
              className="max-h-72 min-h-0 flex-1 overflow-y-auto px-3 pb-3 lg:max-h-none"
            >
              {visible.length === 0 ? (
                <p className="px-2 py-6 text-sm text-ink-soft">
                  {filter === 'todo'
                    ? 'Every verdict has a decision.'
                    : 'Nothing decided yet.'}
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {visible.map((item) => (
                    <li
                      key={item.id}
                      className="[contain-intrinsic-size:auto_96px] [content-visibility:auto]"
                    >
                      <QueueRow
                        item={item}
                        active={item.id === selected?.id}
                        onSelect={() => setChosenId(item.id)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </nav>
            <p className="hidden items-center gap-2 border-t border-line px-5 py-3 text-xs text-ink-soft lg:flex">
              <Kbd>J</Kbd>
              <Kbd>K</Kbd> move
              <Kbd className="ml-2">P</Kbd> pass
              <Kbd className="ml-2">V</Kbd> violation
            </p>
          </aside>

          <section
            aria-label="Verdict"
            className="min-h-0 overflow-y-auto px-5 py-6 sm:px-8"
          >
            {selected ? (
              <VerdictDetail
                key={selected.id}
                labId={labId}
                item={selected}
                picked={picked}
                onToggleLine={(line) =>
                  setPicks((all) => ({
                    ...all,
                    [selected.id]: toggleLine(picked, line),
                  }))
                }
                onDecide={decideSelected}
                pending={decide.isPending}
                error={
                  decide.isError && decide.variables?.item.id === selected.id
                    ? decide.error
                    : null
                }
              />
            ) : (
              <AllDecided />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
