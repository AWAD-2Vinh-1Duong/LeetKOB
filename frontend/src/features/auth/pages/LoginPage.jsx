import { useMutation } from '@tanstack/react-query';
import { Navigate, useLocation } from 'react-router';
import { CodeView } from '@/shared/components/CodeView.jsx';
import { ProblemNotice } from '@/shared/components/Notice.jsx';
import { Wordmark } from '@/shared/components/Wordmark.jsx';
import { Button } from '@/shared/ui/button.jsx';
import { Input } from '@/shared/ui/input.jsx';
import { Label } from '@/shared/ui/label.jsx';
import { login } from '../api/auth.api.js';
import { useApi, useSession } from '../context/session-context.js';

const SAMPLE = `#include <algorithm>

void mergeSort(int a[], int n) {
    std::sort(a, a + n);
}`;

/** @type {Map<number, import('@/shared/components/CodeView.jsx').MarkTone>} */
const SAMPLE_MARKS = new Map([[4, 'violation']]);

export function LoginPage() {
  const api = useApi();
  const { session, signIn } = useSession();
  const location = useLocation();
  const mutation = useMutation({
    /** @param {{ email: string, password: string }} credentials */
    mutationFn: (credentials) => login(api, credentials),
    onSuccess: (result) => signIn(result.token),
  });

  if (session) {
    /** @type {string} */
    const from =
      location.state?.from ??
      (session.role === 'observer' ? '/observability' : '/');
    return <Navigate to={from} replace />;
  }

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    mutation.mutate({
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
    });
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      <section
        aria-label="What LeeTKOB does"
        className="relative hidden overflow-hidden bg-[#5a3ff0] px-12 py-14 text-white lg:flex lg:flex-col lg:justify-center lg:gap-10 xl:px-16"
      >
        <Wordmark className="text-3xl" />
        <div className="flex max-w-xl flex-col gap-7">
          <h2 className="max-w-[18ch] text-balance font-display text-[clamp(2.75rem,4vw,4rem)] leading-tight font-extrabold tracking-tight">
            Your C++ lab workspace
          </h2>
          <p className="max-w-md text-lg leading-relaxed text-white/90">
            Submit your code and see which tests pass. Your TA reviews flagged
            lines before publishing marks.
          </p>
          <div className="rounded-2xl bg-card p-5 text-ink">
            <p className="font-display text-lg font-bold">
              Example lab · Merge sort
            </p>
            <p className="mt-1 mb-3 text-sm text-ink-soft">
              Implement merge sort without calling std::sort.
            </p>
            <CodeView
              label="Example submission with line 4 flagged for review"
              source={SAMPLE}
              marks={SAMPLE_MARKS}
            />
            <p className="mt-3 text-sm font-semibold">
              Line 4 flagged for TA review
            </p>
          </div>
        </div>
      </section>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <Wordmark className="text-3xl lg:hidden" />
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-4xl font-extrabold tracking-tight">
              Sign in
            </h1>
            <p className="text-ink-soft">
              Use the account your course gave you.
            </p>
          </div>
          <form
            className="flex flex-col gap-5"
            onSubmit={onSubmit}
            noValidate={false}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </div>
            {mutation.isError && <ProblemNotice error={mutation.error} />}
            <Button type="submit" size="lg" disabled={mutation.isPending}>
              {mutation.isPending ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
