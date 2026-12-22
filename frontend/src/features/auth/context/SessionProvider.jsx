import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { createApiClient } from '@/shared/api/client.js';
import { loadSession, SESSION_KEY, sessionFromToken } from '../lib/session.js';
import { SessionContext } from './session-context.js';

/**
 * Holds the session in memory and sessionStorage (cleared when the tab closes), and the
 * one API client that reads it.
 * @param {{ children: import('react').ReactNode }} props
 */
export function SessionProvider({ children }) {
  const [session, setSession] = useState(() => loadSession(sessionStorage));

  const queryClient = useQueryClient();

  const signOut = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    // The next user of this tab must not see what this one loaded.
    queryClient.clear();
  }, [queryClient]);

  const signIn = useCallback(
    /** @param {string} token */
    (token) => {
      const next = sessionFromToken(token);
      if (!next) throw new Error('The server returned a token without a role.');
      queryClient.clear();
      sessionStorage.setItem(SESSION_KEY, token);
      setSession(next);
    },
    [queryClient],
  );

  const api = useMemo(
    () =>
      createApiClient({
        baseUrl: '/api',
        // sessionStorage is the single place the token lives, so a request
        // never carries a token the UI has already dropped.
        getToken: () => sessionStorage.getItem(SESSION_KEY),
        onUnauthenticated: signOut,
      }),
    [signOut],
  );

  const value = useMemo(
    () => ({ session, api, signIn, signOut }),
    [session, api, signIn, signOut],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}
