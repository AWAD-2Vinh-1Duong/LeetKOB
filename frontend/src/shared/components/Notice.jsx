import { cn } from 'cn';
import { CircleAlert } from 'lucide-react';
import { ProblemError } from '@/shared/api/client.js';
import { problemMessage } from '@/shared/api/problems.js';

/**
 * An error from the API, said in the interface's words.
 * @param {{ error: unknown, className?: string }} props
 */
export function ProblemNotice({ error, className }) {
  return (
    <p
      role="alert"
      className={cn(
        'flex items-start gap-2 rounded-xl border border-coral-ink/25 bg-coral/10 px-3.5 py-2.5 text-sm font-medium text-coral-ink',
        className,
      )}
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>
        {problemMessage(error)}
        {error instanceof ProblemError && error.problem.errors?.length ? (
          <ul className="mt-1 list-disc pl-4 font-normal">
            {error.problem.errors.map((e) => (
              <li key={e.path}>
                <span className="font-mono">{e.path || 'body'}</span>:{' '}
                {e.message}
              </li>
            ))}
          </ul>
        ) : null}
      </span>
    </p>
  );
}
