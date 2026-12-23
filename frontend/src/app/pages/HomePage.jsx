import { ArrowRight, FlaskConical, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useSession } from '@/features/auth/context/session-context.js';
import { isStaff } from '@/features/auth/lib/session.js';
import { Page, PageTitle } from '@/shared/components/Page.jsx';
import { useNow } from '@/shared/hooks/use-now.js';
import { recentLabs } from '@/shared/lib/recent.js';
import { formatSpan } from '@/shared/lib/time.js';
import { buttonVariants } from '@/shared/ui/button-variants.js';
import { Button } from '@/shared/ui/button.jsx';
import { Input } from '@/shared/ui/input.jsx';
import { Label } from '@/shared/ui/label.jsx';

// The API has no "list my labs" endpoint yet (docs/contract/ only has GET /labs/{labId}),
// so the home page opens a lab by its code and remembers the labs opened in this browser.
export function HomePage() {
  const navigate = useNavigate();
  const { session } = useSession();
  const now = useNow();
  const staff = session ? isStaff(session.role) : false;
  const recent = session ? recentLabs(localStorage, session.userId) : [];

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  function onSubmit(event) {
    event.preventDefault();
    const labId = String(
      new FormData(event.currentTarget).get('labId') ?? '',
    ).trim();
    if (labId) navigate(`/labs/${encodeURIComponent(labId)}`);
  }

  return (
    <Page>
      <PageTitle
        title={staff ? 'Labs you run' : 'Your labs'}
        eyebrow={staff ? 'Teaching' : 'Learning'}
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <section
          aria-labelledby="recent-heading"
          className="flex flex-col gap-3"
        >
          <h2
            id="recent-heading"
            className="text-sm font-semibold text-ink-soft"
          >
            Opened recently
          </h2>
          {recent.length === 0 ? (
            <div className="flex flex-col items-start gap-2 rounded-2xl border border-dashed border-line px-6 py-10">
              <FlaskConical aria-hidden="true" className="size-8 text-grape" />
              <p className="font-display text-xl font-bold">No labs here yet</p>
              <p className="max-w-sm text-ink-soft">
                Open a lab with its code and it stays on this list, on this
                browser.
              </p>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {recent.map((lab) => (
                <li key={lab.id}>
                  <Link
                    to={`/labs/${encodeURIComponent(lab.id)}`}
                    className="group flex h-full flex-col gap-3 rounded-2xl border border-line bg-card p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-grape/40"
                  >
                    <span className="font-mono text-xs text-ink-soft">
                      {lab.id}
                    </span>
                    <span className="font-display text-xl leading-tight font-bold">
                      {lab.title}
                    </span>
                    <span className="mt-auto flex items-center justify-between text-sm text-ink-soft">
                      Opened {formatSpan(now - lab.at)} ago
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 text-grape transition-transform group-hover:translate-x-0.5"
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside
          className={
            recent.length === 0
              ? 'order-first flex flex-col gap-4 lg:order-none'
              : 'flex flex-col gap-4'
          }
        >
          <form
            onSubmit={onSubmit}
            className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5"
          >
            <Label htmlFor="labId">Open a lab</Label>
            <Input
              id="labId"
              name="labId"
              placeholder="lab-sorting"
              autoComplete="off"
              required
            />
            <p className="text-sm text-ink-soft">
              {staff
                ? 'The code is in the address of the lab page.'
                : 'Your TA shares the code with the lab announcement.'}
            </p>
            <Button type="submit">Open lab</Button>
          </form>
          {staff && (
            <Link
              to="/labs/new"
              className={buttonVariants({ variant: 'outline' })}
            >
              <Plus aria-hidden="true" />
              Create a lab
            </Link>
          )}
        </aside>
      </div>
    </Page>
  );
}
