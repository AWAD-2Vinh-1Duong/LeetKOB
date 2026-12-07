import { createContext, use } from 'react';

/**
 * @typedef {object} SessionValue
 * @property {import('../lib/session.js').Session | null} session
 * @property {import('@/shared/api/client.js').ApiClient} api
 * @property {(token: string) => void} signIn
 * @property {() => void} signOut
 */

export const SessionContext = createContext(
  /** @type {SessionValue | null} */ (null),
);

/** @returns {SessionValue} */
export function useSession() {
  const value = use(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside <SessionProvider>.');
  }
  return value;
}

/** The API client; every feature reaches the server through it. */
export function useApi() {
  return useSession().api;
}
