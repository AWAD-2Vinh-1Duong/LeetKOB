import { CodeView } from '@/shared/components/CodeView.jsx';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { VerdictTag } from '@/shared/components/VerdictTag.jsx';
import { Button } from '@/shared/ui/button.jsx';
import { Kbd } from '@/shared/ui/kbd.jsx';
import { DecisionHistory } from './DecisionHistory.jsx';

/** @typedef {import('../api/review-queue.api.js').ReviewItem} ReviewItem */

/** The open verdict: constraint, checker's reason, code with evidence lines, decision bar. */
/**
 * @param {{
 *   labId: string,
 *   item: ReviewItem,
 *   picked: number[],
 *   onToggleLine: (line: number) => void,
 *   onDecide: (verdict: 'pass' | 'violation') => void,
 *   pending: boolean,
 *   error: unknown,
 * }} props
 */
export function VerdictDetail({
  labId,
  item,
  picked,
  onToggleLine,
  onDecide,
  pending,
  error,
}) {
  /** @type {Map<number, import('@/shared/components/CodeView.jsx').MarkTone>} */
  const marks = new Map(picked.map((line) => [line, 'violation']));
  const decided = item.decision;

  return (
    <article className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-3">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
          <span className="font-mono font-semibold text-ink">
            {item.constraintId.toUpperCase()}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{item.studentId}</span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-coral-ink">
              −{item.deduction}
            </strong>{' '}
            if violated
          </span>
        </p>
        <h2 className="font-display text-2xl leading-snug font-bold tracking-tight text-balance sm:text-[28px]">
          {item.constraint}
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-ink-soft">Checker says</span>
          <VerdictTag verdict={item.proposal.verdict} />
          {decided && (
            <>
              <span className="text-ink-soft">· you decided</span>
              <VerdictTag verdict={decided.verdict} />
            </>
          )}
        </div>
        {item.proposal.reason && (
          <p className="rounded-xl border border-lemon-ink/20 bg-lemon/20 px-3.5 py-2.5 text-sm">
            <span className="font-semibold">Why unsure: </span>
            {item.proposal.reason}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm text-ink-soft">
          Highlighted lines are the evidence. Click a line number to add or
          remove it.
        </p>
        <CodeView
          label={`Code of ${item.studentId}`}
          source={item.source}
          marks={marks}
          onToggleLine={onToggleLine}
        />
      </div>

      {decided && <DecisionHistory labId={labId} verdictId={item.id} />}

      <div className="sticky bottom-0 -mx-2 flex flex-col gap-3 rounded-2xl border border-line bg-card/95 p-4 shadow-[0_-12px_30px_-24px_rgb(26_21_48/0.5)] backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm" aria-live="polite">
          {picked.length > 0 ? (
            <>
              Evidence:{' '}
              <span className="font-mono font-semibold">
                {picked.length === 1 ? 'line ' : 'lines '}
                {picked.join(', ')}
              </span>
            </>
          ) : (
            <span className="text-ink-soft">
              No lines picked. A violation needs at least one.
            </span>
          )}
        </p>
        <div className="flex gap-2">
          <Button
            variant="pass"
            onClick={() => onDecide('pass')}
            disabled={pending}
          >
            Pass <Kbd>P</Kbd>
          </Button>
          <Button
            variant="violation"
            onClick={() => onDecide('violation')}
            disabled={pending || picked.length === 0}
          >
            Violation <Kbd>V</Kbd>
          </Button>
        </div>
      </div>
      {error ? <ProblemNotice error={error} /> : null}
    </article>
  );
}
