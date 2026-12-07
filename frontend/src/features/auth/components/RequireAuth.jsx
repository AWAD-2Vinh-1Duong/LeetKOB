import { Navigate, Outlet, useLocation } from 'react-router';
import { NotFoundPage } from '@/app/pages/NotFoundPage.jsx';
import { useSession } from '../context/session-context.js';

/**
 * Sends a signed-out user to /login. With `roles`, a signed-in user of another role
 * sees a 404-style page, as the API answers "exists but not yours" with a 404.
 * @param {{ roles?: Array<import('../lib/session.js').Role> }} props
 */
export function RequireAuth({ roles }) {
  const { session } = useSession();
  const location = useLocation();
  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (roles && !roles.includes(session.role)) {
    return <NotFoundPage />;
  }
  return <Outlet />;
}
