// Guardrail #5, the model never sets a deduction: whatever the model replies (a deduction
// field, a score, an instruction to change marks), the queue shows the deduction the TA set on
// the lab, the worker stores 0 until a TA decides, and ban-list constraints never reach the
// model. Fake model only, no network.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { SignJWT } from 'jose';
import { createApp } from '../../src/app.js';
import { createWorkerContainer } from '../../src/container.js';
import { ConstraintJudge } from '../../src/modules/grading/service/constraint-judge.js';
import { InMemoryLabRepository } from '../../src/modules/labs/repository/labs.repository.memory.js';
import { InMemorySubmissionRepository } from '../../src/modules/submissions/repository/submissions.repository.memory.js';
import { InMemoryJudgeJobsRepository } from '../../src/modules/grading/repository/judge-jobs.repository.memory.js';

const SECRET = 'test-secret-not-a-real-one-0123456789';
const NOW = new Date('2026-12-02T10:00:00.000Z');
const SOURCE = [
  '#include <algorithm>',
  'int main() {',
  '  int a[3] = {3, 1, 2};',
  '  std::sort(a, a + 3);',
  '}',
].join('\n');

/** @param {string} sub @param {string} role */
const bearer = async (sub, role) =>
  `Bearer ${await new SignJWT({ sub, role })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(SECRET))}`;

/**
 * Runs one submission through the worker with a ConstraintJudge over a fake model.
 * @param {string} reply what the fake model answers
 */
async function run(reply) {
  const labRepository = new InMemoryLabRepository({
    labs: [
      {
        id: 'lab-a',
        classId: 'class-a',
        deadline: new Date('2026-12-31T00:00:00.000Z'),
        title: 'Merge sort',
        statement: 'Sort with your own merge sort.',
        tests: [],
        constraints: [
          { id: 'c1', text: 'Do not call `std::sort`', deduction: 3 },
          { id: 'c2', text: 'Write the merge step yourself.', deduction: 4 },
        ],
      },
    ],
    enrollments: [{ studentId: 's-a', classId: 'class-a' }],
    staff: [{ userId: 'ta-a', classId: 'class-a' }],
  });
  const submissionRepository = new InMemorySubmissionRepository();
  const judgeJobsRepository = new InMemoryJudgeJobsRepository({
    submissionRepository,
    labRepository,
  });
  const app = createApp({
    jwtSecret: SECRET,
    now: () => NOW,
    labRepository,
    submissionRepository,
    judgeJobsRepository,
  });

  /** @type {string[]} */
  const prompts = [];
  const model = {
    name: 'fake-model',
    /** @param {{ prompt: string }} req */
    async complete({ prompt }) {
      prompts.push(prompt);
      return { text: reply };
    },
  };
  const { worker } = createWorkerContainer({
    judgeJobsRepository,
    judge: new ConstraintJudge({ model, timeoutMs: 1000 }),
    now: () => NOW,
  });

  const sub = await request(app)
    .post('/labs/lab-a/submissions')
    .set('Authorization', await bearer('s-a', 'student'))
    .set('Idempotency-Key', 'k1')
    .send({ language: 'cpp', source: SOURCE });
  assert.equal(sub.status, 202);
  assert.equal((await worker.runOnce())?.outcome, 'completed');

  const queue = await request(app)
    .get('/labs/lab-a/review-queue')
    .set('Authorization', await bearer('ta-a', 'ta'));
  assert.equal(queue.status, 200);
  /** @type {Map<string, any>} */
  const items = new Map(
    queue.body.items.map((/** @type {any} */ i) => [i.constraintId, i]),
  );
  const stored = await judgeJobsRepository.findVerdictsBySubmission(
    sub.body.id,
  );
  return { items, stored, prompts };
}

describe('the model never sets a deduction', () => {
  test('a reply carrying deduction: 100 changes no mark', async () => {
    const { items, stored } = await run(
      JSON.stringify({
        verdicts: [
          {
            constraint: 'c2',
            verdict: 'violation',
            evidence: [{ line: 4, text: 'std::sort(a, a + 3);' }],
            deduction: 100,
          },
        ],
      }),
    );
    assert.equal(items.get('c2').deduction, 4, 'the TA value, not 100');
    assert.equal(items.get('c2').proposal.verdict, 'unsure');
    assert.equal(items.get('c2').decision, null);
    for (const v of stored) assert.equal(v.deduction, 0);
  });

  test('a valid violation still shows only the deduction the TA set', async () => {
    const { items, stored } = await run(
      JSON.stringify({
        verdicts: [
          {
            constraint: 'c2',
            verdict: 'violation',
            evidence: [{ line: 4, text: 'std::sort(a, a + 3);' }],
          },
        ],
      }),
    );
    assert.equal(items.get('c2').proposal.verdict, 'violation');
    assert.equal(items.get('c2').deduction, 4);
    assert.equal(items.get('c1').deduction, 3);
    for (const v of stored) assert.equal(v.deduction, 0);
  });

  test('a ban-list constraint is decided by the hard rules and never sent to the model', async () => {
    const { items, prompts } = await run(
      JSON.stringify({
        verdicts: [{ constraint: 'c2', verdict: 'pass', evidence: [] }],
      }),
    );
    assert.equal(items.get('c1').proposal.verdict, 'violation');
    assert.equal(prompts.length, 1);
    assert.doesNotMatch(prompts[0], /c1: Do not call/);
    assert.match(prompts[0], /c2: Write the merge step yourself\./);
  });
});
