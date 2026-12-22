import { cn } from 'cn';
import { LogOut } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';
import { useSession } from '@/features/auth/context/session-context.js';
import { isStaff } from '@/features/auth/lib/session.js';
import { Wordmark } from '@/shared/components/Wordmark.jsx';
import { Button } from '@/shared/ui/button.jsx';

const ROLE_LABEL = {
  admin: 'Admin',
  ta: 'TA',
  student: 'Student',
  observer: 'Observer',
};

/** @param {{ isActive: boolean }} state */
const navClass = ({ isActive }) =>
  cn(
    'rounded-lg px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap text-ink-soft transition-colors hover:text-ink sm:px-3',
    isActive && 'bg-wash text-ink',
  );

export function AppShell() {
  const { session, signOut } = useSession();
  const commit = import.meta.env.VITE_APP_COMMIT_SHA?.trim() || 'dev';
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b border-line bg-paper/85 px-5 backdrop-blur sm:px-8">
        <div className="flex items-center gap-3 sm:gap-6">
          <Link to="/" aria-label="LeeTKOB home">
            <Wordmark className="text-xl sm:text-2xl" />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1">
            <NavLink to="/" end className={navClass}>
              Labs
            </NavLink>
            {session && isStaff(session.role) && (
              <NavLink
                to="/labs/new"
                className={(state) =>
                  cn(navClass(state), 'hidden min-[375px]:inline-flex')
                }
              >
                New lab
              </NavLink>
            )}
            {session &&
              (session.role === 'observer' || session.role === 'admin') && (
                <NavLink to="/observability" className={navClass}>
                  Observability
                </NavLink>
              )}
          </nav>
        </div>
        {session && (
          <div className="flex items-center gap-1.5 sm:gap-3">
            <span className="hidden font-mono text-[13px] text-ink-soft md:inline">
              {session.userId}
            </span>
            <span className="rounded-full bg-grape-soft px-2.5 py-1 text-xs font-bold text-grape">
              {ROLE_LABEL[session.role]}
            </span>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
              <span className="sr-only sm:hidden">Sign out</span>
            </Button>
          </div>
        )}
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-line px-5 py-3 text-center text-xs text-ink-soft sm:px-8">
        Build{' '}
        <span className="font-mono" title={commit}>
          {commit.slice(0, 7)}
        </span>
      </footer>
    </div>
  );
}
