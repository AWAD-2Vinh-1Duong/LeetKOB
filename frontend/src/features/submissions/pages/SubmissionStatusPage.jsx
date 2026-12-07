import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import { ArrowLeft, Check, X } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useApi } from '@/features/auth/context/session-context.js';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { Page } from '@/shared/components/Page.jsx';
import { formatDateTime } from '@/shared/lib/time.js';
import { Skeleton } from '@/shared/ui/skeleton.jsx';
import { pollInterval } from '../lib/submission-status.js';
import { getSubmission, submissionQueryKey } from '../api/submissions.api.js';

/** @typedef {import('../api/submissions.api.js').SubmissionStatus} SubmissionStatus */

// The judge really moves through these in order, so the steps are numbered.
const STEPS = /** @type {const} */ ([
  'queued',
  'compiling',
  'running',
  'judged',
]);
const STEP_LABEL = {
  queued: 'In the queue',
  compiling: 'Compiling',
  running: 'Running tests',
  judged: 'Judged',
};

/** @type {Record<SubmissionStatus, { title: string, body: string }>} */
const COPY = {
  queued: {
    title: 'Waiting for a free judge',
    body: 'Submissions are judged in the order they arrive. This page updates by itself.',
  },
  compiling: {
    title: 'Compiling your code',
    body: 'g++ is building your solution inside the sandbox.',
  },
  running: {
    title: 'Running the tests',
    body: 'Your program is running against every test of the lab.',
  },
  judged: {
    title: 'Judged',
    body: 'Your code ran against every test. Any rule check goes to your TA, and your mark appears once they publish it.',
  },
  failed: {
    title: 'Judging stopped',
    body: 'The judge could not finish this submission. Check that it compiles with g++, then submit again.',
  },
};

export function SubmissionStatusPage() {
  const { submissionId = '' } = useParams();
  const api = useApi();
  const submission = useQuery({
    queryKey: submissionQueryKey(submissionId),
    queryFn: () => getSubmission(api, submissionId),
    refetchInterval: (query) => pollInterval(query.state.data?.status),
  });

  if (submission.isPending) {
    return (
      <Page className="max-w-3xl">
        <Skeleton className="mb-6 h-14 w-2/3" />
        <Skeleton className="h-24" />
      </Page>
    );
  }
  if (submission.isError) {
    return (
      <Page className="max-w-3xl">
        <ProblemNotice error={submission.error} />
      </Page>
    );
  }

  const { data } = submission;
  const failed = data.status === 'failed';
  const current = failed ? -1 : STEPS.findIndex((step) => step === data.status);
  const copy = COPY[data.status];

  return (
    <Page className="max-w-3xl">
      <Link
        to={`/labs/${encodeURIComponent(data.labId)}`}
        className="mb-8 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-grape"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to the lab
      </Link>
      <p className="mb-3 font-mono text-sm text-ink-soft">
        Submission {data.id.slice(0, 8)} · sent {formatDateTime(data.createdAt)}
      </p>
      <div aria-live="polite">
        <h1 className="mb-3 font-display text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl">
          {copy.title}
        </h1>
        <p className="mb-10 max-w-xl text-lg text-ink-soft">{copy.body}</p>
      </div>
      {current >= 0 && data.status !== 'judged' && (
        <p className="mb-4 flex items-center gap-2 text-sm font-medium text-grape">
          <span aria-hidden="true" className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-grape/60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-grape" />
          </span>
          Live
        </p>
      )}

      <ol className="grid grid-cols-4 gap-2" aria-label="Progress">
        {STEPS.map((step, index) => {
          const done = !failed && index < current;
          const active = !failed && index === current;
          const finished = active && step === 'judged';
          return (
            <li
              key={step}
              className="flex flex-col gap-3"
              aria-current={active ? 'step' : undefined}
            >
              <span
                className={cn(
                  'h-2 rounded-full bg-wash',
                  (done || finished) && 'bg-grape',
                  active && !finished && 'animate-pulse bg-grape/60',
                  failed && 'bg-coral/50',
                )}
              />
              <span className="flex items-center gap-2 text-sm">
                <span
                  className={cn(
                    'grid size-6 place-items-center rounded-full border border-line font-mono text-xs',
                    (done || finished) &&
                      'border-grape bg-grape text-grape-ink',
                    active && !finished && 'border-grape text-grape',
                  )}
                >
                  {done || finished ? (
                    <Check
                      aria-hidden="true"
                      className="size-3.5"
                      strokeWidth={3}
                    />
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={cn(
                    'hidden sm:inline',
                    done || active ? 'font-semibold' : 'text-ink-soft',
                  )}
                >
                  {STEP_LABEL[step]}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      {failed && (
        <p className="mt-8 flex items-center gap-2 font-semibold text-coral-ink">
          <X aria-hidden="true" className="size-5" /> Not judged
        </p>
      )}
      {data.deduction !== undefined && (
        <div className="mt-10 flex items-baseline gap-4 rounded-2xl border border-line bg-card p-6">
          <span
            className={cn(
              'font-display text-5xl font-extrabold tabular-nums',
              data.deduction > 0 ? 'text-coral-ink' : 'text-mint-ink',
            )}
          >
            {data.deduction > 0 ? `−${data.deduction}` : '0'}
          </span>
          <span className="text-ink-soft">
            {data.deduction > 0
              ? 'marks deducted after your TA reviewed the rule checks.'
              : 'marks deducted. Every rule check passed.'}
          </span>
        </div>
      )}
    </Page>
  );
}
