import { cn } from 'cn';
import { useQuery } from '@tanstack/react-query';
import { RotateCw, Search } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useApi } from '@/features/auth/context/session-context.js';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { Page, PageTitle } from '@/shared/components/Page.jsx';
import { Skeleton } from '@/shared/ui/skeleton.jsx';
import { Button } from '@/shared/ui/button.jsx';
import { FIELD, Input } from '@/shared/ui/input.jsx';
import { Label } from '@/shared/ui/label.jsx';
import {
  getObservabilityLogs,
  getObservabilityOverview,
  getSubmissionTrace,
  overviewQueryKey,
} from '../api/observability.api.js';
import { AlertCard } from '../components/AlertCard.jsx';
import { LogsTable } from '../components/LogsTable.jsx';
import { MetricsGrid } from '../components/MetricsGrid.jsx';
import { TraceView } from '../components/TraceView.jsx';

const LEVELS = ['', 'debug', 'info', 'warn', 'error'];

export function ObservabilityPage() {
  const api = useApi();
  const [searchParams, setSearchParams] = useSearchParams();
  const submissionId = searchParams.get('submissionId') ?? '';
  const requestId = searchParams.get('requestId') ?? '';
  const traceId = searchParams.get('traceId') ?? '';
  const rawLevel = searchParams.get('level') ?? '';
  const level = /** @type {'debug' | 'info' | 'warn' | 'error' | ''} */ (
    LEVELS.includes(rawLevel) ? rawLevel : ''
  );

  const overview = useQuery({
    queryKey: overviewQueryKey,
    queryFn: () => getObservabilityOverview(api),
    refetchInterval: 5000,
  });

  const logs = useQuery({
    queryKey: [
      'observability',
      'logs',
      submissionId,
      requestId,
      traceId,
      level,
    ],
    queryFn: () =>
      getObservabilityLogs(api, {
        ...(submissionId ? { submissionId } : {}),
        ...(requestId ? { requestId } : {}),
        ...(traceId ? { traceId } : {}),
        ...(level ? { level } : {}),
      }),
    refetchInterval: 5000,
  });

  const trace = useQuery({
    queryKey: ['observability', 'trace', submissionId],
    queryFn: () => getSubmissionTrace(api, submissionId),
    enabled: submissionId !== '',
    refetchInterval: submissionId ? 5000 : false,
  });

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const key of ['submissionId', 'requestId', 'traceId', 'level']) {
      const value = String(form.get(key) ?? '').trim();
      if (value) next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  }

  function clearFilters() {
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  /** @param {string} id */
  function openSubmission(id) {
    if (!id) return;
    setSearchParams({ submissionId: id }, { replace: true });
  }

  return (
    <Page>
      <PageTitle eyebrow="Operations" title="Observability">
        <p className="max-w-2xl text-ink-soft">
          Structured logs, the trace that crosses the queue into the worker, and
          the dashboard for the judge SLO. Read-only view; every row carries{' '}
          <code className="font-mono text-sm">level</code>,{' '}
          <code className="font-mono text-sm">time</code>,{' '}
          <code className="font-mono text-sm">service</code> and{' '}
          <code className="font-mono text-sm">submissionId</code>.
        </p>
      </PageTitle>

      {overview.isPending && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      )}
      {overview.isError && <ProblemNotice error={overview.error} />}
      {overview.data && (
        <>
          <AlertCard overview={overview.data} />
          <MetricsGrid overview={overview.data} />
        </>
      )}

      <section
        aria-labelledby="explorer-heading"
        className="mt-10 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="explorer-heading"
              className="font-display text-2xl font-bold"
            >
              Logs &amp; traces
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-soft">
              Paste the submission id a student sees (or a request/trace id) and
              search. Clicking a submission id in the table opens its logs and
              its trace below.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void overview.refetch();
              void logs.refetch();
              if (submissionId) void trace.refetch();
            }}
          >
            <RotateCw aria-hidden="true" />
            Refresh
          </Button>
        </div>

        <form
          onSubmit={onSubmit}
          className="grid gap-3 rounded-2xl border border-line bg-card p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_9rem_auto] lg:items-end"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="obs-submissionId">Submission id</Label>
            <Input
              key={`submissionId-${submissionId}`}
              id="obs-submissionId"
              name="submissionId"
              defaultValue={submissionId}
              placeholder="8f0c…"
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-sm"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="obs-requestId">Request id</Label>
            <Input
              key={`requestId-${requestId}`}
              id="obs-requestId"
              name="requestId"
              defaultValue={requestId}
              placeholder="x-request-id"
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-sm"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="obs-traceId">Trace id</Label>
            <Input
              key={`traceId-${traceId}`}
              id="obs-traceId"
              name="traceId"
              defaultValue={traceId}
              placeholder="32 hex chars"
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-sm"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="obs-level">Level</Label>
            <select
              key={`level-${level}`}
              id="obs-level"
              name="level"
              defaultValue={level}
              className={cn(FIELD, 'h-11')}
            >
              <option value="">Any</option>
              <option value="debug">debug</option>
              <option value="info">info</option>
              <option value="warn">warn</option>
              <option value="error">error</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit">
              <Search aria-hidden="true" />
              Search
            </Button>
            <Button type="button" variant="ghost" onClick={clearFilters}>
              Clear
            </Button>
          </div>
        </form>

        <div className="rounded-2xl border border-line bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h3 className="text-sm font-semibold text-ink-soft">
              Log rows
              {logs.data ? ` · ${logs.data.items.length}` : ''}
            </h3>
            <span className="text-xs text-ink-soft">
              newest first · auto-refreshes every 5s
            </span>
          </div>
          {logs.isPending && <Skeleton className="m-5 h-40" />}
          {logs.isError && (
            <div className="p-5">
              <ProblemNotice error={logs.error} />
            </div>
          )}
          {logs.data && (
            <LogsTable
              items={logs.data.items}
              onSelectSubmission={openSubmission}
            />
          )}
        </div>

        <div className="rounded-2xl border border-line bg-card p-5">
          <div className="mb-4">
            <h3 className="font-display text-xl font-bold">Trace</h3>
            <p className="mt-1 text-sm text-ink-soft">
              HTTP request → queue enqueue → worker claim → sandbox → hard rules
              → model call (model, tokens, cost) → saved verdict.
            </p>
          </div>
          {!submissionId && (
            <p className="text-sm text-ink-soft">
              Enter a submission id above to open its trace.
            </p>
          )}
          {submissionId && trace.isPending && <Skeleton className="h-32" />}
          {submissionId && trace.isError && (
            <ProblemNotice error={trace.error} />
          )}
          {submissionId && trace.data && <TraceView trace={trace.data} />}
        </div>
      </section>
    </Page>
  );
}
