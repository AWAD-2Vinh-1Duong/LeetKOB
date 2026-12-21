import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isExpired,
  loadSession,
  SESSION_KEY,
  sessionFromToken,
} from './session.js';

/** @param {Record<string, unknown>} claims */
function jwt(claims) {
  const part = (/** @type {object} */ value) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'HS256', typ: 'JWT' })}.${part(claims)}.signature`;
}

/** @param {Record<string, string>} initial */
function memoryStorage(initial) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (/** @type {string} */ k) => map.get(k) ?? null,
    removeItem: (/** @type {string} */ k) => void map.delete(k),
  };
}

describe('sessionFromToken', () => {
  it('reads sub, role and exp', () => {
    const token = jwt({ sub: 'ta-1', role: 'ta', exp: 2_000_000_000 });
    assert.deepEqual(sessionFromToken(token), {
      token,
      userId: 'ta-1',
      role: 'ta',
      expiresAt: 2_000_000_000_000,
    });
  });

  it('accepts the read-only observer role', () => {
    const token = jwt({
      sub: 'observer-1',
      role: 'observer',
      exp: 2_000_000_000,
    });
    assert.equal(sessionFromToken(token)?.role, 'observer');
  });

  it('rejects an unknown role, a missing claim and a non-JWT', () => {
    assert.equal(
      sessionFromToken(jwt({ sub: 'u', role: 'root', exp: 1 })),
      null,
    );
    assert.equal(sessionFromToken(jwt({ role: 'ta', exp: 1 })), null);
    assert.equal(sessionFromToken('not-a-jwt'), null);
    assert.equal(sessionFromToken('a.%%%.c'), null);
  });
});

describe('loadSession', () => {
  it('drops an expired token from storage', () => {
    const token = jwt({ sub: 's', role: 'student', exp: 100 });
    const storage = memoryStorage({ [SESSION_KEY]: token });
    assert.equal(loadSession(storage, 100_000), null);
    assert.equal(storage.map.has(SESSION_KEY), false);
  });

  it('keeps a valid token', () => {
    const token = jwt({ sub: 's', role: 'student', exp: 200 });
    const session = loadSession(
      memoryStorage({ [SESSION_KEY]: token }),
      100_000,
    );
    assert.equal(session?.role, 'student');
    assert.ok(session && !isExpired(session, 100_000));
  });
});
