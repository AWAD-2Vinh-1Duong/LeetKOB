// The session is the bearer token from POST /auth/login (auth-and-lab-access.md section 1).
// The client reads `sub`, `role` and `exp` from it only to pick screens; the server still
// checks every request, so a forged claim only shows a page the API then refuses.

/** @typedef {'admin' | 'ta' | 'student' | 'observer'} Role */

/**
 * @typedef {object} Session
 * @property {string} token
 * @property {string} userId
 * @property {Role} role
 * @property {number} expiresAt epoch milliseconds
 */

const ROLES = new Set(['admin', 'ta', 'student', 'observer']);
export const SESSION_KEY = 'leetkob.session';

/**
 * @param {string} token
 * @returns {Session | null} null when the token is not a JWT with the claims we need
 */
export function sessionFromToken(token) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const json = new TextDecoder().decode(
      Uint8Array.from(atob(toBase64(parts[1])), (c) => c.charCodeAt(0)),
    );
    const claims = JSON.parse(json);
    if (
      typeof claims.sub !== 'string' ||
      !ROLES.has(claims.role) ||
      typeof claims.exp !== 'number'
    ) {
      return null;
    }
    return {
      token,
      userId: claims.sub,
      role: claims.role,
      expiresAt: claims.exp * 1000,
    };
  } catch {
    return null;
  }
}

/**
 * @param {Session} session
 * @param {number} [now]
 */
export function isExpired(session, now = Date.now()) {
  return session.expiresAt <= now;
}

/** @param {Role} role */
export function isStaff(role) {
  return role === 'ta' || role === 'admin';
}

/**
 * @param {Pick<Storage, 'getItem' | 'removeItem'>} storage
 * @param {number} [now]
 * @returns {Session | null}
 */
export function loadSession(storage, now = Date.now()) {
  const token = storage.getItem(SESSION_KEY);
  if (!token) return null;
  const session = sessionFromToken(token);
  if (!session || isExpired(session, now)) {
    storage.removeItem(SESSION_KEY);
    return null;
  }
  return session;
}

/** @param {string} base64url */
function toBase64(base64url) {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  return base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
}
