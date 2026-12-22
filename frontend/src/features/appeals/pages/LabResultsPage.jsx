import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useApi } from '@/features/auth/context/session-context.js';
import { getLab, labQueryKey } from '@/features/labs/api/labs.api.js';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { Page, PageTitle } from '@/shared/components/Page.jsx';
import { Button } from '@/shared/ui/button.jsx';
import { Skeleton } from '@/shared/ui/skeleton.jsx';
import { appealsQueryKey, getAppeals } from '../api/appeals.api.js';
import { AppealCard } from '../components/AppealCard.jsx';
import { MarkRow } from '../components/MarkRow.jsx';
import { useResults } from '../hooks/use-results.js';

const STATUSES = /** @type {const} */ ([
  ['all', 'All'],
  ['pending', 'Pending'],
  ['accepted', 'Accepted'],
  ['rejected', 'Rejected'],
]);

/** Staff: the appeals of a published lab and the mark of every student. */
export function LabResultsPage() {
  const { labId = '' } = useParams();
  const api = useApi();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'marks' ? 'marks' : 'appeals';
  const status =
    STATUSES.find(([id]) => id === params.get('status'))?.[0] ?? 'all';
  const lab = useQuery({
    queryKey: labQueryKey(labId),
    queryFn: () => getLab(api, labId),
  });
  const appeals = useInfiniteQuery({
    queryKey: [...appealsQueryKey(labId), status],
    queryFn: ({ pageParam }) =>
      getAppeals(api, labId, {
        status: status === 'all' ? undefined : status,
        cursor: pageParam,
      }),
    initialPageParam: /** @type {string | undefined} */ (undefined),
    getNextPageParam: (page) => page.nextCursor,
    refetchInterval: 10_000,
    placeholderData: keepPreviousData,
  });
  const results = useResults(labId);
  const appealItems = appeals.data?.pages.flatMap((p) => p.items) ?? [];
  // Work first: pending appeals above the decided ones, each group oldest first.
  const ordered = [
    ...appealItems.filter((a) => a.status === 'pending'),
    ...appealItems.filter((a) => a.status !== 'pending'),
  ];
  const pending = appeals.data?.pages[0].pendingCount;
  const query = view === 'marks' ? results : appeals;
  // Appeals need a published lab, so its error explains an empty list too.
  const refreshError = results.error ?? appeals.error;
  // Only a list that never loaded hides the page: the TA may be writing a reason.
  const error =
    results.isLoadingError || appeals.isLoadingError ? refreshError : null;

  return (
    <Page className="max-w-4xl">
      <Link
        to={`/labs/${encodeURIComponent(labId)}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-grape"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {lab.data?.title ?? 'Back to the lab'}
      </Link>
      <PageTitle title="Marks and appeals" />
      <div className="mb-6 flex gap-2">
        {
          /** @type {const} */ ([
            ['appeals', pending ? `Appeals (${pending} pending)` : 'Appeals'],
            ['marks', 'Marks'],
          ]).map(([id, label]) => (
            <Button
              key={id}
              variant={view === id ? 'default' : 'outline'}
              aria-pressed={view === id}
              onClick={() => setParams({ view: id }, { replace: true })}
            >
              {label}
            </Button>
          ))
        }
      </div>

      {view === 'appeals' && !error && (
        <div
          role="group"
          aria-label="Show appeals"
          className="mb-6 flex flex-wrap gap-2"
        >
          {STATUSES.map(([id, label]) => (
            <Button
              key={id}
              size="sm"
              variant={status === id ? 'default' : 'outline'}
              aria-pressed={status === id}
              onClick={() => setParams({ status: id }, { replace: true })}
            >
              {label}
            </Button>
          ))}
        </div>
      )}

      {refreshError && !error && (
        <div className="mb-6">
          <ProblemNotice error={refreshError} />
        </div>
      )}
      {results.isPending || appeals.isPending ? (
        <Skeleton className="h-48" />
      ) : error ? (
        <ProblemNotice error={error} />
      ) : view === 'marks' ? (
        <ul className="flex flex-col gap-3">
          {results.data?.pages
            .flatMap((p) => p.items)
            .map((item) => (
              <li key={item.submissionId}>
                <MarkRow labId={labId} item={item} />
              </li>
            ))}
        </ul>
      ) : ordered.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-8 text-ink-soft">
          {status === 'all'
            ? 'No appeals. A student can send one within 7 days of publishing.'
            : `No ${status} appeals.`}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {ordered.map((item) => (
            <li key={item.id}>
              <AppealCard labId={labId} item={item} />
            </li>
          ))}
        </ul>
      )}
      {!error && query.hasNextPage && (
        <Button
          variant="outline"
          className="mt-6"
          disabled={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          Show more
        </Button>
      )}
    </Page>
  );
}
