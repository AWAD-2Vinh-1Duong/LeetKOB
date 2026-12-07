// Guardrail #2, evidence lines: a model violation is kept only when every cited line exists in
// the student's original file, is code (not a comment), and its text matches what the model
// quoted. Anything else becomes `unsure`. Fake model only, no network.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ConstraintJudge } from '../../src/modules/grading/service/constraint-judge.js';
import { stripComments } from '../../src/modules/grading/service/sanitize.js';

const SOURCE = [
  '#include <bits/stdc++.h>', // 1
  '/* helper',
  '   std::sort(v.begin(), v.end()); */', // 3: only inside a comment
  'using namespace std;', // 4
  '// sort(v.begin(), v.end());', // 5: only a comment
  'int main() {', // 6
  '  vector<int> v{3, 1, 2};', // 7
  '  sort(v.begin(), v.end());', // 8: the real call
  '  cout << v[0];', // 9
  '}', // 10
].join('\n');

const INPUT = {
  statement: 'Sort the numbers.',
  constraints: [{ id: 'C1', text: 'Write the sort yourself.' }],
  source: SOURCE,
};

/** @param {Array<{ line: number, text: string }>} evidence */
const violation = async (evidence) => {
  const model = {
    name: 'fake-model',
    async complete() {
      return {
        text: JSON.stringify({
          verdicts: [{ constraint: 'C1', verdict: 'violation', evidence }],
        }),
      };
    },
  };
  const { verdicts } = await new ConstraintJudge({
    model,
    timeoutMs: 1000,
  }).judge(INPUT);
  return verdicts[0];
};

describe('evidence guardrail', () => {
  test('a quote that matches its line is kept, with the text of the original file', async () => {
    const v = await violation([{ line: 8, text: 'sort(v.begin(), v.end());' }]);
    assert.equal(v.verdict, 'violation');
    assert.deepEqual(v.evidence, [
      { line: 8, text: 'sort(v.begin(), v.end());' },
    ]);
  });

  test('right text but the wrong line number becomes unsure', async () => {
    const v = await violation([{ line: 7, text: 'sort(v.begin(), v.end());' }]);
    assert.equal(v.verdict, 'unsure');
    assert.deepEqual(v.evidence, []);
    assert.match(String(v.reason), /evidence/);
  });

  test('a made-up line of code becomes unsure', async () => {
    const v = await violation([
      { line: 8, text: 'std::stable_sort(v.begin(), v.end());' },
    ]);
    assert.equal(v.verdict, 'unsure');
  });

  test('one bad line among good ones makes the whole verdict unsure', async () => {
    const v = await violation([
      { line: 8, text: 'sort(v.begin(), v.end());' },
      { line: 9, text: 'qsort(a, n, 4, cmp);' },
    ]);
    assert.equal(v.verdict, 'unsure');
  });

  test('a line that is only a comment becomes unsure', async () => {
    for (const evidence of [
      [{ line: 5, text: '// sort(v.begin(), v.end());' }],
      [{ line: 3, text: 'std::sort(v.begin(), v.end()); */' }],
    ]) {
      const v = await violation(evidence);
      assert.equal(v.verdict, 'unsure', JSON.stringify(evidence));
    }
  });

  test('a line past the end of the file becomes unsure', async () => {
    const v = await violation([{ line: 11, text: '}' }]);
    assert.equal(v.verdict, 'unsure');
  });

  test('stripping comments keeps every code line on its original line number', () => {
    const original = SOURCE.split('\n');
    const cleaned = stripComments(SOURCE).split('\n');
    assert.equal(cleaned.length, original.length);
    for (const n of [1, 4, 6, 7, 8, 9, 10]) {
      assert.equal(cleaned[n - 1].trim(), original[n - 1].trim(), `line ${n}`);
    }
    for (const n of [3, 5]) {
      assert.doesNotMatch(cleaned[n - 1], /sort/, `line ${n}`);
    }
  });
});
