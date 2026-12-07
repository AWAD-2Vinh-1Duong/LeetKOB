import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isFinalStatus, pollInterval } from './submission-status.js';

describe('pollInterval', () => {
  it('keeps polling while the submission is in the queue or the sandbox', () => {
    for (const status of /** @type {const} */ ([
      'queued',
      'compiling',
      'running',
    ])) {
      assert.equal(pollInterval(status), 1500);
      assert.equal(isFinalStatus(status), false);
    }
    assert.equal(pollInterval(undefined), 1500);
  });

  it('stops at judged or failed', () => {
    assert.equal(pollInterval('judged'), false);
    assert.equal(pollInterval('failed'), false);
  });
});
