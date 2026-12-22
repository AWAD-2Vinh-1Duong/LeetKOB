import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from 'cn';
import { MessageSquareWarning } from 'lucide-react';
import { useState } from 'react';
import { useApi } from '@/features/auth/context/session-context.js';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { useNow } from '@/shared/hooks/use-now.js';
import { formatDateTime } from '@/shared/lib/time.js';
import { Button } from '@/shared/ui/button.jsx';
import { createAppeal } from '../api/appeals.api.js';
import { AppealTag } from './AppealTag.jsx';
import { Evidence } from './Evidence.jsx';
import { MarkHistory } from './MarkHistory.jsx';
import { ReasonForm } from './ReasonForm.jsx';

/** @typedef {import('../api/appeals.api.js').Deduction} Deduction */

/**
 * The published mark with its deductions, and the appeal on each. Before publishing it
 * says so; the server alone decides whether an appeal is allowed.
 * @param {{
 *   submission: import('@/features/submissions/api/submissions.api.js').Submission,
 *   canAppeal: boolean,
 * }} props
 */
export function ResultPanel({ submission, canAppeal }) {
  const now = useNow();
  const { result } = submission;
  if (!result) {
    return canAppeal ? <EarlyAppeal submissionId={submission.id} /> : null;
  }
  const open = now <= new Date(result.appealUntil).getTime();

  return (
    <section aria-label="Your mark" className="mt-10 flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-2xl border border-line bg-card p-6">
        <p className="font-display text-6xl font-extrabold tabular-nums">
          {result.mark}
          <span className="text-2xl text-ink-soft"> / 10</span>
        </p>
        <p className="text-ink-soft">
          Published {formatDateTime(result.publishedAt)}
        </p>
        {!result.graded && (
          <p className="w-full text-sm text-ink-soft">
            You submitted again after this one. Your mark for the lab is the one
            on your last submission.
          </p>
        )}
        {submission.accepted === false && (
          <p className="w-full text-sm text-ink-soft">
            A submission that does not pass every test starts at 0.
          </p>
        )}
      </div>

      {result.deductions.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h2 className="font-display text-2xl font-bold">Deductions</h2>
          {canAppeal && (
            <p className="text-sm text-ink-soft">
              {open
                ? `You can appeal each deduction once, until ${formatDateTime(result.appealUntil)}.`
                : `Appeals closed ${formatDateTime(result.appealUntil)}.`}
            </p>
          )}
          <ul className="flex flex-col gap-3">
            {result.deductions.map((d) => (
              <li key={d.verdictId}>
                <DeductionCard
                  submissionId={submission.id}
                  deduction={d}
                  canAppeal={canAppeal && open}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        submission.accepted !== false && (
          <p className="text-ink-soft">
            No deductions. You followed every rule of this lab.
          </p>
        )
      )}
      <MarkHistory changes={result.changes} />
    </section>
  );
}

/** @param {{ submissionId: string, deduction: Deduction, canAppeal: boolean }} props */
function DeductionCard({ submissionId, deduction: d, canAppeal }) {
  const [writing, setWriting] = useState(false);
  const appeal = useAppeal(submissionId);
  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 rounded-md bg-wash px-1.5 py-0.5 font-mono text-[11px] font-bold text-ink-soft">
          {d.constraintId.toUpperCase()}
        </span>
        <h3 className="flex-1 leading-snug font-semibold">{d.constraint}</h3>
        <span
          className={cn(
            'font-display text-xl font-extrabold tabular-nums',
            d.active ? 'text-coral-ink' : 'text-ink-soft line-through',
          )}
        >
          −{d.deduction}
        </span>
      </div>
      <Evidence lines={d.evidence} />
      {d.appeal ? (
        <div className="flex flex-col gap-2 border-t border-line pt-3 text-sm">
          <AppealTag status={d.appeal.status} />
          <p className="break-words whitespace-pre-wrap">
            <span className="font-semibold">You wrote: </span>
            {d.appeal.reason}
          </p>
          {d.appeal.decisionReason && d.appeal.decidedAt && (
            <p className="break-words whitespace-pre-wrap">
              <span className="font-semibold">
                {d.appeal.decidedBy} answered{' '}
                {formatDateTime(d.appeal.decidedAt)}:{' '}
              </span>
              {d.appeal.decisionReason}
            </p>
          )}
        </div>
      ) : writing ? (
        <ReasonForm
          label="Why is this deduction wrong?"
          hint="Point at the lines that matter. You can appeal this deduction only once."
          actions={[{ id: 'send', label: 'Send appeal' }]}
          onSubmit={(_, reason) =>
            appeal.mutate({ verdictId: d.verdictId, reason })
          }
          onCancel={() => setWriting(false)}
          pending={appeal.isPending}
          error={appeal.error}
        />
      ) : (
        canAppeal && (
          <Button
            variant="outline"
            className="self-start"
            onClick={() => setWriting(true)}
          >
            Appeal this deduction
          </Button>
        )
      )}
    </article>
  );
}

/** @param {string} submissionId */
function useAppeal(submissionId) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    /** @param {{ verdictId: string, reason: string }} input */
    mutationFn: (input) => createAppeal(api, { submissionId, ...input }),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: ['submissions', submissionId],
      }),
  });
}

/**
 * There is no deduction to point at yet, so the server's refusal is the answer.
 * @param {{ submissionId: string }} props
 */
function EarlyAppeal({ submissionId }) {
  const appeal = useAppeal(submissionId);
  return (
    <section className="mt-10 flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line p-6">
      <h2 className="flex items-center gap-2 font-display text-xl font-bold">
        <MessageSquareWarning aria-hidden="true" className="size-5" />
        No mark yet
      </h2>
      <p className="text-ink-soft">
        Your mark and any deduction show up here as soon as your TA publishes
        the lab. You then have 7 days to appeal.
      </p>
      <Button
        variant="outline"
        disabled={appeal.isPending}
        onClick={() => appeal.mutate({ verdictId: 'none', reason: 'Early' })}
      >
        Appeal
      </Button>
      {appeal.isError && <ProblemNotice error={appeal.error} />}
    </section>
  );
}
