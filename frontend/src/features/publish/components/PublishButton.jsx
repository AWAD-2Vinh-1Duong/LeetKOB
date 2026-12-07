import { useMutation } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useRef, useState } from 'react';
import { useApi } from '@/features/auth/context/session-context.js';
import { publishSummary } from '@/features/review-queue/lib/review-state.js';
import { newIdempotencyKey } from '@/shared/api/client.js';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { formatDateTime } from '@/shared/lib/time.js';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog.jsx';
import { Button } from '@/shared/ui/button.jsx';
import { publishLab } from '../api/publish.api.js';

/**
 * Publishing is the step that is hard to undo (brief section 3): it waits until every
 * verdict is decided, then shows the totals and asks once more.
 * @param {{
 *   labId: string,
 *   items: import('@/features/review-queue/api/review-queue.api.js').ReviewItem[],
 *   ready: boolean,
 * }} props
 */
export function PublishButton({ labId, items, ready }) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const key = useRef(/** @type {string | null} */ (null));
  const mutation = useMutation({
    mutationFn: () => {
      key.current ??= newIdempotencyKey();
      return publishLab(api, { labId, idempotencyKey: key.current });
    },
    onSuccess: () => {
      key.current = null;
      setOpen(false);
    },
  });
  const summary = publishSummary(items);

  return (
    <div className="flex items-center gap-3">
      {mutation.isSuccess ? (
        <p role="status" className="text-sm">
          <span className="font-semibold">Published</span>{' '}
          <span className="text-ink-soft">
            {formatDateTime(mutation.data.publishedAt)}
          </span>
        </p>
      ) : (
        !ready && (
          <p className="hidden text-sm text-ink-soft sm:block">
            Decide every verdict to publish
          </p>
        )
      )}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <Button disabled={!ready} onClick={() => setOpen(true)}>
          <Send aria-hidden="true" />
          {mutation.isSuccess ? 'Publish again' : 'Publish marks'}
        </Button>
        <AlertDialogContent>
          <AlertDialogTitle>Publish marks for this lab?</AlertDialogTitle>
          <AlertDialogDescription render={<div />}>
            <dl className="mb-4 grid grid-cols-3 gap-2">
              <Stat label="violations" value={summary.violations} />
              <Stat
                label="students lose marks"
                value={summary.studentsWithDeductions}
              />
              <Stat label="marks deducted" value={summary.deduction} />
            </dl>
            <p>
              Students see their deductions as soon as you publish. Changing a
              mark after that means a new publication.
            </p>
          </AlertDialogDescription>
          {mutation.isError && <ProblemNotice error={mutation.error} />}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialogClose render={<Button variant="outline" />}>
              Keep reviewing
            </AlertDialogClose>
            <Button
              onClick={() => mutation.mutate()}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Publishing…' : 'Publish marks'}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** @param {{ label: string, value: number }} props */
function Stat({ label, value }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-0.5 rounded-xl bg-wash px-3 py-2.5">
      <dt className="text-xs leading-tight">{label}</dt>
      <dd className="font-display text-2xl font-extrabold text-ink tabular-nums">
        {value}
      </dd>
    </div>
  );
}
