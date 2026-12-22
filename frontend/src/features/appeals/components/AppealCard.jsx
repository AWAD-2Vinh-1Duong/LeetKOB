import { useApi } from '@/features/auth/context/session-context.js';
import { CodeView } from '@/shared/components/CodeView.jsx';
import { formatDateTime } from '@/shared/lib/time.js';
import { decideAppeal } from '../api/appeals.api.js';
import { useLabMutation } from '../hooks/use-lab-mutation.js';
import { AppealTag } from './AppealTag.jsx';
import { Evidence } from './Evidence.jsx';
import { ReasonForm } from './ReasonForm.jsx';

/** @param {{ labId: string, item: import('../api/appeals.api.js').AppealItem }} props */
export function AppealCard({ labId, item }) {
  const api = useApi();
  const decide = useLabMutation(
    labId,
    /** @param {{ decision: 'accepted' | 'rejected', reason: string }} input */
    (input) => decideAppeal(api, { labId, appealId: item.id, ...input }),
  );
  /** @type {Map<number, import('@/shared/components/CodeView.jsx').MarkTone>} */
  const marks = new Map(item.evidence.map((e) => [e.line, 'violation']));

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <AppealTag status={item.status} />
        <span className="font-mono font-semibold">{item.studentId}</span>
        <span className="text-ink-soft">
          {formatDateTime(item.createdAt)} · mark now {item.mark}
        </span>
      </header>
      <h2 className="flex items-start justify-between gap-4 font-display text-xl leading-snug font-bold">
        {item.constraint}
        <span className="text-coral-ink tabular-nums">−{item.deduction}</span>
      </h2>
      <p className="break-words whitespace-pre-wrap">
        <span className="font-semibold">Student: </span>
        {item.reason}
      </p>
      <Evidence lines={item.evidence} />
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-grape">
          Whole submission
        </summary>
        <CodeView
          className="mt-3 max-h-96"
          label={`Code of ${item.studentId}`}
          source={item.source}
          marks={marks}
        />
      </details>
      {item.status === 'pending' ? (
        <ReasonForm
          label="Reason for your decision"
          hint="The student reads it. A decision is final."
          actions={[
            { id: 'accepted', label: 'Accept appeal', variant: 'pass' },
            { id: 'rejected', label: 'Reject appeal', variant: 'violation' },
          ]}
          onSubmit={(decision, reason) =>
            decide.mutate({
              decision: /** @type {'accepted' | 'rejected'} */ (decision),
              reason,
            })
          }
          pending={decide.isPending}
          error={decide.error}
        />
      ) : (
        item.decidedAt && (
          <p className="border-t border-line pt-3 text-sm break-words whitespace-pre-wrap">
            <span className="font-semibold">
              {item.decidedBy}, {formatDateTime(item.decidedAt)}:{' '}
            </span>
            {item.decisionReason}
          </p>
        )
      )}
    </article>
  );
}
