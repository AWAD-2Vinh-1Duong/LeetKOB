import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createApiClient, ProblemError } from './client.js';

/**
 * @param {Response} response
 * @returns {{ fetchImpl: typeof fetch, calls: Array<{ url: string, init: RequestInit }> }}
 */
function fakeFetch(response) {
  /** @type {Array<{ url: string, init: RequestInit }>} */
  const calls = [];
  const fetchImpl = /** @type {typeof fetch} */ (
    async (url, init) => {
      calls.push({ url: String(url), init: init ?? {} });
      return response;
    }
  );
  return { fetchImpl, calls };
}

/** @param {RequestInit} init */
const headersOf = (init) =>
  /** @type {Record<string, string>} */ (init.headers);

describe('createApiClient', () => {
  it('sends the bearer token, the Idempotency-Key and a JSON body', async () => {
    const { fetchImpl, calls } = fakeFetch(
      Response.json({ id: 's1', status: 'queued' }, { status: 202 }),
    );
    const api = createApiClient({
      baseUrl: '/api',
      getToken: () => 'tok',
      fetchImpl,
    });

    const result = await api.request('POST', '/labs/l1/submissions', {
      body: { language: 'cpp', source: 'int main(){}' },
      idempotencyKey: 'key-1',
    });

    assert.deepEqual(result, { id: 's1', status: 'queued' });
    assert.equal(calls[0].url, '/api/labs/l1/submissions');
    const headers = headersOf(calls[0].init);
    assert.equal(headers.Authorization, 'Bearer tok');
    assert.equal(headers['Idempotency-Key'], 'key-1');
    assert.equal(headers['Content-Type'], 'application/json');
    assert.equal(
      calls[0].init.body,
      '{"language":"cpp","source":"int main(){}"}',
    );
  });

  it('adds defined query parameters only', async () => {
    const { fetchImpl, calls } = fakeFetch(Response.json({ items: [] }));
    const api = createApiClient({
      baseUrl: '/api',
      getToken: () => null,
      fetchImpl,
    });
    await api.request('GET', '/labs/l1/review-queue', {
      query: { cursor: 'abc', other: undefined },
    });
    assert.equal(calls[0].url, '/api/labs/l1/review-queue?cursor=abc');
    assert.equal(headersOf(calls[0].init).Authorization, undefined);
  });

  it('throws a ProblemError carrying the RFC 9457 type, title, status and slug', async () => {
    const problem = {
      type: 'https://leettkob.dev/problems/lab-closed',
      title: 'Lab is closed for submissions',
      status: 409,
      detail: 'The deadline has passed.',
    };
    const { fetchImpl } = fakeFetch(
      new Response(JSON.stringify(problem), {
        status: 409,
        headers: { 'Content-Type': 'application/problem+json' },
      }),
    );
    const api = createApiClient({
      baseUrl: '/api',
      getToken: () => 'tok',
      fetchImpl,
    });

    await assert.rejects(api.request('POST', '/labs/l1/submissions'), (err) => {
      assert.ok(err instanceof ProblemError);
      assert.equal(err.slug, 'lab-closed');
      assert.equal(err.status, 409);
      assert.deepEqual(err.problem, problem);
      return true;
    });
  });

  it('turns a non-problem error page into a generic problem with the status', async () => {
    const { fetchImpl } = fakeFetch(
      new Response('<html>Bad gateway</html>', {
        status: 502,
        statusText: 'Bad Gateway',
      }),
    );
    const api = createApiClient({
      baseUrl: '/api',
      getToken: () => null,
      fetchImpl,
    });
    await assert.rejects(api.request('GET', '/labs/l1'), (err) => {
      assert.ok(err instanceof ProblemError);
      assert.equal(err.status, 502);
      assert.equal(err.slug, 'about:blank');
      return true;
    });
  });

  it('calls onUnauthenticated on a 401 sent with a token', async () => {
    let signedOut = 0;
    const { fetchImpl } = fakeFetch(
      Response.json(
        {
          type: 'https://leettkob.dev/problems/unauthenticated',
          title: 'Authentication required',
          status: 401,
        },
        { status: 401 },
      ),
    );
    const api = createApiClient({
      baseUrl: '/api',
      getToken: () => 'expired',
      onUnauthenticated: () => signedOut++,
      fetchImpl,
    });
    await assert.rejects(api.request('GET', '/labs/l1'), ProblemError);
    assert.equal(signedOut, 1);
  });

  it('does not sign out on a wrong password (401 without a token)', async () => {
    let signedOut = 0;
    const { fetchImpl } = fakeFetch(
      Response.json(
        {
          type: 'https://leettkob.dev/problems/invalid-credentials',
          title: 'Email or password is wrong',
          status: 401,
        },
        { status: 401 },
      ),
    );
    const api = createApiClient({
      baseUrl: '/api',
      getToken: () => null,
      onUnauthenticated: () => signedOut++,
      fetchImpl,
    });
    await assert.rejects(
      api.request('POST', '/auth/login', { body: {} }),
      ProblemError,
    );
    assert.equal(signedOut, 0);
  });
});
