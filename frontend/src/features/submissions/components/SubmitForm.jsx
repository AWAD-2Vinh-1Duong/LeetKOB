import { useMutation } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useApi, useSession } from '@/features/auth/context/session-context.js';
import { newIdempotencyKey } from '@/shared/api/client.js';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { useUnsavedWarning } from '@/shared/hooks/use-unsaved-warning.js';
import { rememberSubmission } from '@/shared/lib/recent.js';
import { Button } from '@/shared/ui/button.jsx';
import { Label } from '@/shared/ui/label.jsx';
import { CodeEditor } from './CodeEditor.jsx';
import { submitSolution } from '../api/submissions.api.js';

const MAX_BYTES = 65_536;

/** @param {{ labId: string, open: boolean }} props */
export function SubmitForm({ labId, open }) {
  const api = useApi();
  const { session } = useSession();
  const navigate = useNavigate();
  const [source, setSource] = useState('');
  // One key per attempt: a retry after a network error reuses it, so the server
  // replays the first submission instead of queueing a second one.
  const attempt = useRef(
    /** @type {{ key: string, source: string } | null} */ (null),
  );

  const mutation = useMutation({
    /** @param {string} code */
    mutationFn: (code) => {
      if (!attempt.current || attempt.current.source !== code) {
        attempt.current = { key: newIdempotencyKey(), source: code };
      }
      return submitSolution(api, {
        labId,
        source: code,
        idempotencyKey: attempt.current.key,
      });
    },
    onSuccess: (submission) => {
      attempt.current = null;
      if (session)
        rememberSubmission(localStorage, session.userId, labId, submission.id);
      navigate(`/submissions/${submission.id}`);
    },
  });

  useUnsavedWarning(source.trim() !== '' && !mutation.isSuccess);

  const bytes = new TextEncoder().encode(source).length;
  const tooLarge = bytes > MAX_BYTES;

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  function onSubmit(event) {
    event.preventDefault();
    if (source.trim() && !tooLarge) mutation.mutate(source);
  }

  return (
    <section aria-labelledby="submit-heading">
      <form className="flex flex-col gap-3" onSubmit={onSubmit}>
        <div className="flex items-end justify-between gap-4">
          <Label
            htmlFor="source"
            id="submit-heading"
            className="font-display text-xl font-bold"
          >
            Your solution
          </Label>
          <span
            className={
              tooLarge
                ? 'text-sm font-semibold text-coral-ink'
                : 'text-sm text-ink-soft'
            }
          >
            {(bytes / 1024).toFixed(1)} of 64 KB
          </span>
        </div>
        <CodeEditor
          id="source"
          value={source}
          onChange={setSource}
          disabled={!open || mutation.isPending}
          invalid={tooLarge}
        />
        {mutation.isError && <ProblemNotice error={mutation.error} />}
        <div className="flex flex-wrap items-center gap-4">
          <Button
            type="submit"
            size="lg"
            disabled={!open || mutation.isPending || !source.trim() || tooLarge}
          >
            <Send aria-hidden="true" />
            {mutation.isPending ? 'Submitting…' : 'Submit solution'}
          </Button>
          <p className="text-sm text-ink-soft">
            {open
              ? 'C++ only. Your code runs in a sandbox against the TA’s tests.'
              : 'The deadline has passed, so this lab takes no more submissions.'}
          </p>
        </div>
      </form>
    </section>
  );
}
