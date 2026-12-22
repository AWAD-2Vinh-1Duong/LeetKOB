import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createApiClient, ProblemError } from './client.js';
import { readEvents } from './event-stream.js';

/** @param {Uint8Array[]} chunks */
const bodyOf = (chunks) =>
  new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });

const TEXT =
  ': ping\n\nevent: submission\ndata: {"reason":"đúng"}\n\ndata: a\ndata: b\n\nevent: cut\ndata: off';

describe('readEvents', () => {
  it('gives the same events however the bytes are split', async () => {
    const bytes = new TextEncoder().encode(TEXT);
    for (const size of [1, 7, bytes.length]) {
      const chunks = [];
      for (let i = 0; i < bytes.length; i += size)
        chunks.push(bytes.slice(i, i + size));
      /** @type {import('./event-stream.js').ServerEvent[]} */
      const events = [];
      await readEvents(bodyOf(chunks), (e) => events.push(e));
      assert.deepEqual(events, [
        { event: 'submission', data: '{"reason":"đúng"}' },
        { event: 'message', data: 'a\nb' },
      ]);
    }
  });
});

describe('client.stream', () => {
  it('gives up on a silent stream, but not on one that only pings', async () => {
    /** @param {number} pings */
    const client = (pings) =>
      createApiClient({
        baseUrl: '',
        getToken: () => null,
        streamIdleMs: 200,
        fetchImpl: async (_url, init) => {
          const signal = /** @type {AbortSignal} */ (init?.signal);
          return new Response(
            new ReadableStream({
              async start(controller) {
                signal.addEventListener('abort', () =>
                  controller.error(signal.reason),
                );
                for (let i = 0; i < pings; i++) {
                  await new Promise((done) => setTimeout(done, 50));
                  controller.enqueue(new TextEncoder().encode(': ping\n\n'));
                }
                if (pings > 0) controller.close();
              },
            }),
          );
        },
      });
    const options = { signal: new AbortController().signal, onEvent() {} };
    await client(8).stream('/x', options); // 400 ms of pings
    await assert.rejects(client(0).stream('/x', options), {
      name: 'AbortError',
    });
  });

  it('sends the bearer token and turns a refusal into a ProblemError', async () => {
    /** @type {any} */
    let sent;
    const api = createApiClient({
      baseUrl: '/api',
      getToken: () => 't0k',
      fetchImpl: async (url, init) => {
        sent = { url, init };
        return new Response(
          JSON.stringify({
            type: 'https://leettkob.dev/problems/submission-not-found',
            title: 'Submission not found',
            status: 404,
          }),
          { status: 404 },
        );
      },
    });
    await assert.rejects(
      api.stream('/submissions/x/events', {
        signal: new AbortController().signal,
        onEvent: () => {},
      }),
      (err) =>
        err instanceof ProblemError && err.slug === 'submission-not-found',
    );
    assert.equal(sent.url, '/api/submissions/x/events');
    assert.equal(sent.init.headers.Authorization, 'Bearer t0k');
    assert.equal(sent.init.headers.Accept, 'text/event-stream');
  });
});
