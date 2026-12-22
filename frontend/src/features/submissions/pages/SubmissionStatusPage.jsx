import { cn } from 'cn';
import { ArrowLeft, Check, X } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { ResultPanel } from '@/features/appeals/components/ResultPanel.jsx';
import { useSession } from '@/features/auth/context/session-context.js';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { Page } from '@/shared/components/Page.jsx';
import { formatDateTime } from '@/shared/lib/time.js';
import { Skeleton } from '@/shared/ui/skeleton.jsx';
import { useLiveSubmission } from '../hooks/use-live-submission.js';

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
  const { session } = useSession();
  const { submission, live } = useLiveSubmission(submissionId);

  if (submission.isPending) {
    return (
      <Page className="max-w-3xl">
        <Skeleton className="mb-6 h-14 w-2/3" />
        <Skeleton className="h-24" />
      </Page>
    );
  }
  // A failed refresh keeps the page: the student may be writing an appeal.
  if (submission.isLoadingError) {
    return (
      <Page className="max-w-3xl">
        <ProblemNotice error={submission.error} />
      </Page>
    );
  }

  const { data } = submission;
  const failed = data.status === 'failed';
  const current = failed ? -1 : STEPS.findIndex((step) => step === data.status);
  const copy = data.result
    ? {
        title: 'Marks are out',
        body: 'Your TA reviewed this lab and published the marks.',
      }
    : COPY[data.status];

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
          {live ? 'Live' : 'Connecting…'}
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
      {data.accepted !== undefined && (
        <p
          className={cn(
            'mt-8 flex items-center gap-2 font-semibold',
            data.accepted ? 'text-mint-ink' : 'text-coral-ink',
          )}
        >
          {data.accepted ? (
            <Check aria-hidden="true" className="size-5" />
          ) : (
            <X aria-hidden="true" className="size-5" />
          )}
          {data.accepted
            ? 'Accepted: every test passed'
            : 'Not accepted: it does not compile or a test failed'}
        </p>
      )}
      {(data.status === 'judged' || data.result) && (
        <ResultPanel
          submission={data}
          canAppeal={session?.userId === data.studentId}
        />
      )}
    </Page>
  );
}
