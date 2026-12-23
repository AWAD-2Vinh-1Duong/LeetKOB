import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import { ArrowRight, Clock, ListChecks } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { useApi, useSession } from '@/features/auth/context/session-context.js';
import { isStaff } from '@/features/auth/lib/session.js';
import { getMySubmissions } from '@/features/submissions/api/submissions.api.js';
import { SubmitForm } from '@/features/submissions/components/SubmitForm.jsx';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { Page } from '@/shared/components/Page.jsx';
import { useNow } from '@/shared/hooks/use-now.js';
import { rememberLab } from '@/shared/lib/recent.js';
import {
  describeDeadline,
  formatDateTime,
  formatSpan,
} from '@/shared/lib/time.js';
import { buttonVariants } from '@/shared/ui/button-variants.js';
import { Skeleton } from '@/shared/ui/skeleton.jsx';
import { getLab, labQueryKey } from '../api/labs.api.js';

export function LabPage() {
  const { labId = '' } = useParams();
  const api = useApi();
  const { session } = useSession();
  const now = useNow();
  const lab = useQuery({
    queryKey: labQueryKey(labId),
    queryFn: () => getLab(api, labId),
  });

  const staff = session ? isStaff(session.role) : false;
  const mine = useQuery({
    queryKey: [...labQueryKey(labId), 'mine'],
    queryFn: () => getMySubmissions(api, labId),
    enabled: session?.role === 'student',
  });

  const userId = session?.userId;
  const loaded = lab.data;
  useEffect(() => {
    if (userId && loaded) rememberLab(localStorage, userId, loaded);
  }, [userId, loaded]);

  if (lab.isPending) {
    return (
      <Page>
        <Skeleton className="mb-4 h-6 w-40" />
        <Skeleton className="mb-10 h-14 w-2/3" />
        <Skeleton className="h-80" />
      </Page>
    );
  }
  // A failed refresh keeps the page: the student may be typing in the form below.
  if (lab.isLoadingError) {
    return (
      <Page>
        <ProblemNotice error={lab.error} />
      </Page>
    );
  }

  const data = lab.data;
  const deadline = describeDeadline(data.deadline, now);
  const submissions = mine.data?.items ?? [];

  return (
    <Page>
      <header className="mb-10 flex flex-col gap-4">
        <p className="font-mono text-sm text-ink-soft">
          {data.classId} / {data.id}
        </p>
        <h1 className="max-w-4xl font-display text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl">
          {data.title}
        </h1>
        <p
          className={cn(
            'inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold',
            deadline.open
              ? 'bg-grape-soft text-grape'
              : 'bg-wash text-ink-soft',
          )}
        >
          <Clock aria-hidden="true" className="size-4" />
          {deadline.text}
          <span className="font-normal opacity-80">
            · {formatDateTime(data.deadline)}
          </span>
        </p>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="statement-heading">
            <h2
              id="statement-heading"
              className="mb-3 text-sm font-semibold text-ink-soft"
            >
              Statement
            </h2>
            <div className="rounded-2xl border border-line bg-card p-6 text-[15.5px] leading-relaxed whitespace-pre-wrap">
              {data.statement}
            </div>
          </section>
          {!staff && <SubmitForm labId={labId} open={deadline.open} />}
        </div>

        <aside className="flex flex-col gap-6 lg:sticky lg:top-24">
          <section
            aria-labelledby="rules-heading"
            className="rounded-2xl border border-line bg-card p-5"
          >
            <h2
              id="rules-heading"
              className="mb-1 font-display text-xl font-bold"
            >
              Rules for this lab
            </h2>
            <p className="mb-4 text-sm text-ink-soft">
              Breaking a rule costs the marks shown, after a TA confirms it.
            </p>
            {data.constraints.length === 0 ? (
              <p className="text-sm text-ink-soft">
                This lab has no extra rules.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.constraints.map((c) => (
                  <li key={c.id} className="flex items-start gap-3">
                    <span className="mt-0.5 rounded-md bg-wash px-1.5 py-0.5 font-mono text-[11px] font-bold text-ink-soft">
                      {c.id.toUpperCase()}
                    </span>
                    <span className="flex-1 text-[15px] leading-snug">
                      {c.text}
                    </span>
                    <span className="shrink-0 font-display font-extrabold text-coral-ink tabular-nums">
                      −{c.deduction}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {staff ? (
            <section className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
              <p className="flex items-center gap-2 text-sm text-ink-soft">
                <ListChecks aria-hidden="true" className="size-4" />
                {data.tests?.length ?? 0} tests
              </p>
              <Link
                to={`/labs/${encodeURIComponent(labId)}/review`}
                className={buttonVariants({ size: 'lg' })}
              >
                Open review queue
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                to={`/labs/${encodeURIComponent(labId)}/results`}
                className={buttonVariants({ variant: 'outline' })}
              >
                Marks and appeals
              </Link>
            </section>
          ) : (
            submissions.length > 0 && (
              <section
                aria-labelledby="mine-heading"
                className="rounded-2xl border border-line bg-card p-5"
              >
                <h2
                  id="mine-heading"
                  className="mb-3 font-display text-xl font-bold"
                >
                  Your submissions
                </h2>
                <ul className="flex flex-col gap-1">
                  {submissions.map((s) => (
                    <li key={s.id}>
                      <Link
                        to={`/submissions/${encodeURIComponent(s.id)}`}
                        className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm hover:bg-wash"
                      >
                        <span className="font-mono">{s.id.slice(0, 8)}</span>
                        <span className="text-ink-soft">
                          {formatSpan(now - new Date(s.createdAt).getTime())}{' '}
                          ago
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )
          )}
        </aside>
      </div>
    </Page>
  );
}
