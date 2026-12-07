import { Link } from 'react-router';
import { Page } from '@/shared/components/Page.jsx';

export function NotFoundPage() {
  return (
    <Page className="flex flex-col items-start gap-4 py-24">
      <p className="font-mono text-sm text-ink-soft">404</p>
      <h1 className="font-display text-5xl font-extrabold tracking-tight">
        Nothing at this address
      </h1>
      <p className="max-w-md text-ink-soft">
        The page does not exist, or your account cannot open it.
      </p>
      <Link to="/" className="font-semibold text-grape hover:underline">
        Go to your labs
      </Link>
    </Page>
  );
}
