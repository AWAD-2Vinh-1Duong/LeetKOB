import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyFilter,
  countByFilter,
  initialEvidence,
  nextUndecided,
  publishSummary,
  replaceItem,
  stepSelection,
  toggleLine,
} from './review-state.js';

/**
 * @param {string} id
 * @param {Partial<import('../api/review-queue.api.js').ReviewItem>} [over]
 * @returns {import('../api/review-queue.api.js').ReviewItem}
 */
function item(id, over = {}) {
  return {
    id,
    submissionId: `sub-${id}`,
    studentId: `student-${id}`,
    source: 'int main() {}\n',
    constraintId: 'c1',
    constraint: 'Use merge sort',
    deduction: 3,
    proposal: {
      verdict: 'violation',
      evidence: [
        { line: 4, text: 'x' },
        { line: 2, text: 'y' },
      ],
    },
    decision: null,
    ...over,
  };
}

/** @param {'pass' | 'violation'} verdict @param {number} deduction */
const decided = (verdict, deduction = 0) => ({
  verdict,
  evidence: verdict === 'violation' ? [{ line: 7, text: 'z' }] : [],
  deduction,
  reviewedBy: 'ta-1',
  reviewedAt: '2026-12-07T10:00:00Z',
});

describe('filters', () => {
  const items = [
    item('a'),
    item('b', { decision: decided('pass') }),
    item('c'),
  ];
  it('counts and filters by decision', () => {
    assert.deepEqual(countByFilter(items), { todo: 2, done: 1, all: 3 });
    assert.deepEqual(
      applyFilter(items, 'todo').map((i) => i.id),
      ['a', 'c'],
    );
    assert.deepEqual(
      applyFilter(items, 'done').map((i) => i.id),
      ['b'],
    );
    assert.equal(applyFilter(items, 'all').length, 3);
  });
});

describe('evidence lines', () => {
  it('starts from the proposal, sorted and unique', () => {
    assert.deepEqual(initialEvidence(item('a')), [2, 4]);
  });
  it('starts from the TA decision once there is one', () => {
    assert.deepEqual(
      initialEvidence(item('a', { decision: decided('violation', 3) })),
      [7],
    );
  });
  it('toggles a line in and out, keeping order', () => {
    assert.deepEqual(toggleLine([2, 9], 5), [2, 5, 9]);
    assert.deepEqual(toggleLine([2, 5, 9], 5), [2, 9]);
  });
});

describe('moving through the queue', () => {
  const items = [
    item('a', { decision: decided('pass') }),
    item('b'),
    item('c', { decision: decided('pass') }),
    item('d'),
  ];
  it('opens the next undecided item, wrapping around', () => {
    assert.equal(nextUndecided(items, 'b'), 'd');
    assert.equal(nextUndecided(items, 'd'), 'b');
  });
  it('returns null when nothing else is left', () => {
    assert.equal(nextUndecided([item('a')], 'a'), null);
  });
  it('steps within the visible list and stops at the ends', () => {
    assert.equal(stepSelection(items, 'a', -1), 'a');
    assert.equal(stepSelection(items, 'b', 1), 'c');
    assert.equal(stepSelection(items, 'd', 1), 'd');
    assert.equal(stepSelection(items, 'gone', 1), 'a');
    assert.equal(stepSelection([], 'a', 1), null);
  });
});

describe('cache update and summary', () => {
  it('replaces the decided item in whichever page holds it', () => {
    const data = {
      pages: [{ items: [item('a')] }, { items: [item('b')] }],
      pageParams: [],
    };
    const updated = item('b', { decision: decided('pass') });
    const next = replaceItem(data, updated);
    assert.equal(next?.pages[1].items[0].decision?.verdict, 'pass');
    assert.equal(next?.pages[0].items[0], data.pages[0].items[0]);
  });

  it('adds up deductions per decision and counts students once', () => {
    const items = [
      item('a', { studentId: 's1', decision: decided('violation', 3) }),
      item('b', { studentId: 's1', decision: decided('violation', 2) }),
      item('c', { studentId: 's2', decision: decided('pass') }),
      item('d'),
    ];
    assert.deepEqual(publishSummary(items), {
      violations: 2,
      passes: 1,
      deduction: 5,
      studentsWithDeductions: 1,
    });
  });
});
