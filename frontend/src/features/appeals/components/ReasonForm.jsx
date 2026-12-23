import { useId, useState } from 'react';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { Button } from '@/shared/ui/button.jsx';
import { Label } from '@/shared/ui/label.jsx';
import { Textarea } from '@/shared/ui/textarea.jsx';

/**
 * A required reason and the actions that send it: an appeal, a decision or a correction.
 * @template {string} A
 * @param {{
 *   label: string,
 *   hint?: string,
 *   actions: Array<{ id: A, label: string, variant?: 'default' | 'pass' | 'violation' | 'outline' }>,
 *   onSubmit: (action: A, reason: string) => void,
 *   onCancel?: () => void,
 *   pending: boolean,
 *   error: unknown,
 *   children?: import('react').ReactNode,
 * }} props
 */
export function ReasonForm({
  label,
  hint,
  actions,
  onSubmit,
  onCancel,
  pending,
  error,
  children,
}) {
  const id = useId();
  const [reason, setReason] = useState('');
  const text = reason.trim();

  /** @param {import('react').SubmitEvent<HTMLFormElement>} event */
  function submit(event) {
    event.preventDefault();
    const button = /** @type {HTMLButtonElement | null} */ (
      event.nativeEvent.submitter
    );
    if (text && !pending)
      onSubmit(/** @type {A} */ (button?.value ?? actions[0].id), text);
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      {children}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{label}</Label>
        <Textarea
          id={id}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={2000}
          required
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        {hint && (
          <p id={`${id}-hint`} className="text-sm text-ink-soft">
            {hint}
          </p>
        )}
      </div>
      {error ? <ProblemNotice error={error} /> : null}
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Button
            key={action.id}
            type="submit"
            value={action.id}
            variant={action.variant ?? 'default'}
            disabled={pending || !text}
          >
            {action.label}
          </Button>
        ))}
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
