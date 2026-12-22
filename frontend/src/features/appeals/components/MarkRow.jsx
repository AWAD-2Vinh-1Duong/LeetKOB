import { useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useApi } from '@/features/auth/context/session-context.js';
import { newIdempotencyKey } from '@/shared/api/client.js';
import { Button } from '@/shared/ui/button.jsx';
import { Input } from '@/shared/ui/input.jsx';
import { Label } from '@/shared/ui/label.jsx';
import { correctMark } from '../api/appeals.api.js';
import { useLabMutation } from '../hooks/use-lab-mutation.js';
import { MarkHistory } from './MarkHistory.jsx';
import { ReasonForm } from './ReasonForm.jsx';

/** @param {{ labId: string, item: import('../api/appeals.api.js').ResultItem }} props */
export function MarkRow({ labId, item }) {
  const api = useApi();
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [mark, setMark] = useState(String(item.mark));
  // One key per correction: a retry of the same one must not undo a later correction.
  const attempt = useRef({ key: '', mark: '', reason: '' });
  const correct = useLabMutation(
    labId,
    /** @param {string} reason */
    async (reason) => {
      const last = attempt.current;
      if (!last.key || last.mark !== mark || last.reason !== reason)
        attempt.current = { key: newIdempotencyKey(), mark, reason };
      const updated = await correctMark(api, {
        labId,
        submissionId: item.submissionId,
        mark: Number(mark),
        reason,
        idempotencyKey: attempt.current.key,
      });
      attempt.current = { key: '', mark: '', reason: '' };
      return updated;
    },
  );
  const active = item.deductions.filter((d) => d.active);

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link
          to={`/submissions/${encodeURIComponent(item.submissionId)}`}
          className="font-mono font-semibold hover:text-grape"
        >
          {item.studentId}
        </Link>
        <span className="flex-1 text-sm text-ink-soft">
          {active.length === 0
            ? 'No deductions'
            : active
                .map((d) => `${d.constraintId.toUpperCase()} −${d.deduction}`)
                .join(', ')}
        </span>
        <span className="font-display text-2xl font-extrabold tabular-nums">
          {item.mark}
        </span>
        <Button
          variant="outline"
          size="sm"
          aria-expanded={editing}
          onClick={() => {
            setMark(String(item.mark));
            setEditing(!editing);
          }}
        >
          Correct mark
        </Button>
      </div>
      {editing && (
        <ReasonForm
          label="Reason for the correction"
          hint="The student reads it. The old mark stays in the log."
          actions={[{ id: 'save', label: 'Save mark' }]}
          onSubmit={(_, reason) =>
            correct.mutate(reason, { onSuccess: () => setEditing(false) })
          }
          onCancel={() => setEditing(false)}
          pending={correct.isPending}
          error={correct.error}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id}>New mark (0 to 10)</Label>
            <Input
              id={id}
              type="number"
              min={0}
              max={10}
              step={0.01}
              required
              className="w-32"
              value={mark}
              onChange={(e) => setMark(e.target.value)}
            />
          </div>
        </ReasonForm>
      )}
      <MarkHistory changes={item.changes} />
    </article>
  );
}
