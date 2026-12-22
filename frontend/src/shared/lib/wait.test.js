import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { it } from 'node:test';
import { wait } from './wait.js';

it('wait leaves no abort listener behind, however often it is used', async () => {
  const { signal } = new AbortController();
  for (let i = 0; i < 5; i++) await wait(1, signal);
  assert.equal(getEventListeners(signal, 'abort').length, 0);
});

it('wait ends at once when the signal aborts, also before the call', async () => {
  const abort = new AbortController();
  const waiting = wait(60_000, abort.signal);
  abort.abort();
  await waiting;
  await wait(60_000, abort.signal);
  assert.equal(getEventListeners(abort.signal, 'abort').length, 0);
});
