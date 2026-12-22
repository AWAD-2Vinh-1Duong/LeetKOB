import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isFinalStatus,
  pollInterval,
  readUnlessPushed,
  reconnectDelay,
} from './submission-status.js';

describe('pollInterval', () => {
  it('never polls while the stream is connected', () => {
    assert.equal(pollInterval('queued', true), false);
    assert.equal(pollInterval('judged', true), false);
  });

  it('polls without a stream, slower once judged, so publishing still shows up', () => {
    for (const status of /** @type {const} */ ([
      'queued',
      'compiling',
      'running',
    ])) {
      assert.equal(pollInterval(status, false), 2000);
      assert.equal(isFinalStatus(status), false);
    }
    assert.equal(pollInterval(undefined, false), 2000);
    assert.equal(pollInterval('judged', false), 15_000);
    assert.equal(pollInterval('failed', false), 15_000);
  });
});

describe('reconnectDelay', () => {
  it('doubles from 1 s and stops at 15 s', () => {
    assert.deepEqual(
      [0, 1, 2, 3, 4, 50].map(reconnectDelay),
      [1000, 2000, 4000, 8000, 15_000, 15_000],
    );
  });
});

describe('readUnlessPushed', () => {
  /** @param {'answer' | 'error'} end @param {string} [push] while reading */
  const run = (end, push) => {
    let last = /** @type {string | undefined} */ ('earlier push');
    return readUnlessPushed(
      async () => {
        await Promise.resolve();
        if (push) last = push;
        if (end === 'error') throw new Error('offline');
        return 'queued';
      },
      () => last,
    );
  };

  it('keeps what the stream pushed while a slow GET was on its way', async () => {
    assert.equal(await run('answer', 'judged'), 'judged');
    assert.equal(await run('error', 'judged'), 'judged');
  });

  it('uses the answer, or the error, when nothing was pushed meanwhile', async () => {
    assert.equal(await run('answer'), 'queued');
    await assert.rejects(run('error'), /offline/);
  });
});
