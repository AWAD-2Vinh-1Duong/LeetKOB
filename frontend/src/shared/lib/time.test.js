import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { describeDeadline, formatSpan } from './time.js';

const NOW = Date.parse('2026-12-07T10:00:00Z');

describe('describeDeadline', () => {
  it('counts down while the lab is open', () => {
    assert.deepEqual(describeDeadline('2026-12-09T14:30:00Z', NOW), {
      open: true,
      text: 'Closes in 2 days 4 hours',
    });
  });

  it('says how long ago it closed', () => {
    assert.deepEqual(describeDeadline('2026-12-07T09:15:00Z', NOW), {
      open: false,
      text: 'Closed 45 minutes ago',
    });
  });
});

describe('formatSpan', () => {
  it('uses singular and drops a zero part', () => {
    assert.equal(formatSpan(30_000), 'less than a minute');
    assert.equal(formatSpan(60_000), '1 minute');
    assert.equal(formatSpan(3_600_000), '1 hour');
    assert.equal(formatSpan(86_400_000), '1 day');
    assert.equal(formatSpan(90 * 60_000), '1 hour 30 minutes');
  });
});
