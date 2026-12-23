// Guardrail #4, lab cost cap (docs/contract/review-queue.md section 1): once the recorded model
// cost of a lab reaches LLM_COST_CAP_PER_LAB_USD, the worker and the checker stop calling the
// model and write `unsure` with a `cost cap:` reason. Every model here is a fake.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { SignJWT } from 'jose';
import { createApp } from '../../src/app.js';
import { createWorkerContainer } from '../../src/container.js';
import { checkDataset } from '../../src/modules/grading/service/check-dataset.js';
import { InMemoryLabRepository } from '../../src/modules/labs/repository/labs.repository.memory.js';
import { InMemorySubmissionRepository } from '../../src/modules/submissions/repository/submissions.repository.memory.js';
import { InMemoryJudgeJobsRepository } from '../../src/modules/grading/repository/judge-jobs.repository.memory.js';

const SECRET = 'test-secret-not-a-real-one-0123456789';
const NOW = new Date('2026-12-02T10:00:00.000Z');
const SOURCE =
  '#include <algorithm>\nint main(){ int a[2]; std::sort(a, a+2); }\n';

/** @param {string} sub */
const auth = async (sub) =>
  `Bearer ${await new SignJWT({ sub, role: 'student' })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(SECRET))}`;

/** @param {string} id */
const lab = (id) => ({
  id,
  classId: 'c1',
  deadline: new Date('2026-12-31T00:00:00.000Z'),
  title: id,
  statement: 'Sort the numbers with merge sort.',
  tests: [],
  constraints: [
    { id: 'c1', text: 'Do not use `std::sort`', deduction: 50 },
    { id: 'c2', text: 'Must implement merge sort', deduction: 50 },
  ],
});

function fixture() {
  const labRepository = new InMemoryLabRepository({
    labs: [lab('lab-a'), lab('lab-b')],
    enrollments: [{ classId: 'c1', studentId: 's1' }],
  });
  const submissionRepository = new InMemorySubmissionRepository();
  const judgeJobsRepository = new InMemoryJudgeJobsRepository({
    submissionRepository,
    labRepository,
  });
  const app = createApp({
    jwtSecret: SECRET,
    labRepository,
    submissionRepository,
    judgeJobsRepository,
    now: () => NOW,
  });
  return { app, judgeJobsRepository };
}

/** A fake model judge: every call answers pass and costs `costUsd`. */
function fakeJudge(costUsd = 0.01) {
  const judge = {
    calls: 0,
    /** @param {{ constraints: Array<{ id: string }> }} input */
    async judge({ constraints }) {
      judge.calls += 1;
      return {
        verdicts: constraints.map((c) => ({
          constraintId: c.id,
          verdict: /** @type {const} */ ('pass'),
          evidence: [],
          decidedBy: /** @type {const} */ ('model'),
        })),
        call: {
          model: 'fake',
          prompt: 'p',
          response: '{}',
          outcome: /** @type {const} */ ('ok'),
          latencyMs: 1,
          requestId: `req-${judge.calls}`,
          inputTokens: 10,
          outputTokens: 2,
          costUsd,
        },
      };
    },
  };
  return judge;
}

/**
 * @param {import('express').Express} app
 * @param {string} labId
 * @param {string} key
 */
async function submit(app, labId, key) {
  const res = await request(app)
    .post(`/labs/${labId}/submissions`)
    .set('Authorization', await auth('s1'))
    .set('Idempotency-Key', key)
    .send({ language: 'cpp', source: SOURCE });
  assert.equal(res.status, 202);
  return /** @type {string} */ (res.body.id);
}

describe('lab cost cap in the worker', () => {
  test('a lab at its cap gets unsure with a cost-cap reason and no model call', async () => {
    const { app, judgeJobsRepository } = fixture();
    const judge = fakeJudge(0.01);
    const { worker } = createWorkerContainer({
      judgeJobsRepository,
      judge,
      costCapUsd: 0.01,
      now: () => NOW,
    });

    await submit(app, 'lab-a', 'k1');
    await worker.runOnce();
    assert.equal(judge.calls, 1);

    const second = await submit(app, 'lab-a', 'k2');
    assert.equal((await worker.runOnce())?.outcome, 'completed');
    assert.equal(judge.calls, 1, 'the model must not be called past the cap');

    const rows = (await judgeJobsRepository.findReviewQueue('lab-a')).filter(
      (r) => r.submissionId === second,
    );
    const byId = new Map(rows.map((r) => [r.constraintId, r.proposal]));
    // The hard rule still decides the ban-list constraint.
    assert.equal(byId.get('c1')?.verdict, 'violation');
    assert.equal(byId.get('c2')?.verdict, 'unsure');
    assert.match(String(byId.get('c2')?.reason), /^cost cap:/);
  });

  test('a lab under its cap still calls the model', async () => {
    const { app, judgeJobsRepository } = fixture();
    const judge = fakeJudge(0.01);
    const { worker } = createWorkerContainer({
      judgeJobsRepository,
      judge,
      costCapUsd: 0.05,
      now: () => NOW,
    });
    await submit(app, 'lab-a', 'k1');
    await submit(app, 'lab-a', 'k2');
    await worker.runOnce();
    await worker.runOnce();
    assert.equal(judge.calls, 2);
  });

  test('the cost of another lab does not count', async () => {
    const { app, judgeJobsRepository } = fixture();
    const judge = fakeJudge(0.01);
    const { worker } = createWorkerContainer({
      judgeJobsRepository,
      judge,
      costCapUsd: 0.01,
      now: () => NOW,
    });
    await submit(app, 'lab-a', 'k1');
    await worker.runOnce();
    await submit(app, 'lab-b', 'k2');
    await worker.runOnce();
    assert.equal(judge.calls, 2);
  });

  test('with no cap there is no limit', async () => {
    const { app, judgeJobsRepository } = fixture();
    const judge = fakeJudge(5);
    const { worker } = createWorkerContainer({
      judgeJobsRepository,
      judge,
      now: () => NOW,
    });
    await submit(app, 'lab-a', 'k1');
    await submit(app, 'lab-a', 'k2');
    await worker.runOnce();
    await worker.runOnce();
    assert.equal(judge.calls, 2);
  });
});

describe('lab cost cap in the checker', () => {
  const CUSTOM = fileURLToPath(
    new URL('../../eval/custom-cases', import.meta.url),
  );

  test('each problem stops calling the model once its cost reaches the cap', async () => {
    const free = fakeJudge(0.01);
    const all = await checkDataset(CUSTOM, { judge: free });
    const capped = fakeJudge(0.01);
    const { predictions } = await checkDataset(CUSTOM, {
      judge: capped,
      costCapUsd: 0.01,
    });
    // One paid call per problem at most, so fewer calls than without a cap.
    const problems = new Set(all.calls.map((c) => c.solution.split('/')[0]));
    assert.equal(capped.calls, problems.size);
    assert.ok(capped.calls < free.calls);
    const unsure = predictions.filter((p) => p.verdict === 'unsure');
    assert.ok(unsure.length > 0);
  });
});
