import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  recentLabs,
  recentSubmissions,
  rememberLab,
  rememberSubmission,
} from './recent.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (/** @type {string} */ k) => map.get(k) ?? null,
    setItem: (/** @type {string} */ k, /** @type {string} */ v) =>
      void map.set(k, v),
  };
}

describe('recent labs', () => {
  it('puts the latest first, removes duplicates and keeps eight', () => {
    const storage = memoryStorage();
    for (let n = 1; n <= 9; n++)
      rememberLab(storage, 'u1', { id: `lab-${n}`, title: `Lab ${n}` }, n);
    rememberLab(storage, 'u1', { id: 'lab-5', title: 'Lab 5' }, 100);
    const list = recentLabs(storage, 'u1');
    assert.equal(list.length, 8);
    assert.deepEqual(
      list.slice(0, 2).map((l) => l.id),
      ['lab-5', 'lab-9'],
    );
    assert.equal(list.filter((l) => l.id === 'lab-5').length, 1);
  });

  it('keeps users apart and survives a corrupt value', () => {
    const storage = memoryStorage();
    rememberLab(storage, 'u1', { id: 'a', title: 'A' });
    assert.deepEqual(recentLabs(storage, 'u2'), []);
    storage.setItem('leetkob.recent-labs.u3', '{not json');
    assert.deepEqual(recentLabs(storage, 'u3'), []);
  });
});

describe('recent submissions', () => {
  it('is kept per lab', () => {
    const storage = memoryStorage();
    rememberSubmission(storage, 'u1', 'lab-a', 's1', 1);
    rememberSubmission(storage, 'u1', 'lab-b', 's2', 2);
    assert.deepEqual(
      recentSubmissions(storage, 'u1', 'lab-a').map((s) => s.id),
      ['s1'],
    );
  });
});
