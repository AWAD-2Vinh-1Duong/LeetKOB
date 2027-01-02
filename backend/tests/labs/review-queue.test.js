// Contract tests for docs/contract/review-queue.md.
// Verdicts land only in the TA's review queue; a TA decision is the only thing that can
// carry a deduction, and a student never sees a proposal, a decision or a deduction.
import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { SignJWT } from 'jose';
import { createApp } from '../../src/app.js';
import { createWorkerContainer } from '../../src/container.js';
import { InMemoryLabRepository } from '../../src/modules/labs/repository/labs.repository.memory.js';
import { InMemorySubmissionRepository } from '../../src/modules/submissions/repository/submissions.repository.memory.js';
import { InMemoryJudgeJobsRepository } from '../../src/modules/grading/repository/judge-jobs.repository.memory.js';

const SECRET = 'test-secret-not-a-real-one-0123456789';
const PROBLEM_BASE = 'https://leettkob.dev/problems/';
const NOW = new Date('2026-11-27T10:00:00.000Z');
const DEADLINE = new Date('2026-11-28T00:00:00.000Z');
const AFTER_DEADLINE = new Date('2026-11-28T00:00:01.000Z');

/** The app's clock. */
let clock = NOW;

const SOURCE = [
  '#include <algorithm>',
  'int main() {',
  '  int a[3] = {3, 1, 2};',
  '  std::sort(a, a + 3);',
  '',
  '  return 0;',
  '}',
].join('\n');

/** @param {string} sub @param {string} role */
const token = (sub, role) =>
  new SignJWT({ sub, role })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(SECRET));

/**
 * @param {import('supertest').Response} res
 * @param {number} status
 * @param {string} slug
 */
function assertProblem(res, status, slug) {
  assert.equal(res.status, status, JSON.stringify(res.body));
  assert.match(res.headers['content-type'], /^application\/problem\+json/);
  assert.equal(res.body.type, PROBLEM_BASE + slug);
  assert.equal(res.body.status, status);
  assert.equal(typeof res.body.title, 'string');
  assert.equal(typeof res.body.detail, 'string');
  assert.equal(typeof res.body.instance, 'string');
}

/** @type {import('express').Express} */
let app;
/** @type {InMemoryJudgeJobsRepository} */
let judgeJobsRepository;
/** @type {InMemorySubmissionRepository} */
let submissionRepository;

beforeEach(() => {
  clock = NOW;
  const labRepository = new InMemoryLabRepository({
    labs: [
      {
        id: 'lab-a',
        classId: 'class-a',
        deadline: DEADLINE,
        title: 'Merge sort',
        statement: 'Sort the array with your own merge sort.',
        tests: [],
        constraints: [
          { id: 'c1', text: 'Do not call std::sort.', deduction: 3 },
          { id: 'c2', text: 'Write the merge step yourself.', deduction: 4 },
        ],
      },
      {
        id: 'lab-b',
        classId: 'class-b',
        deadline: DEADLINE,
        constraints: [{ id: 'c1', text: 'Use recursion.', deduction: 2 }],
      },
    ],
    enrollments: [
      { studentId: 's-a', classId: 'class-a' },
      { studentId: 's-b', classId: 'class-b' },
    ],
    staff: [
      { userId: 'ta-a', classId: 'class-a' },
      { userId: 'ta-b', classId: 'class-b' },
    ],
  });
  submissionRepository = new InMemorySubmissionRepository();
  judgeJobsRepository = new InMemoryJudgeJobsRepository({
    submissionRepository,
    labRepository,
  });
  app = createApp({
    jwtSecret: SECRET,
    now: () => clock,
    labRepository,
    submissionRepository,
    judgeJobsRepository,
  });
});

/**
 * A student submits, then one worker run judges it with fixed proposals.
 * @param {string} lab @param {string} student
 * @param {Array<{ constraintId: string, verdict: 'pass' | 'violation' | 'unsure', evidence: Array<{ line: number, text: string }> }>} verdicts
 */
async function submitAndJudge(lab, student, verdicts) {
  const res = await request(app)
    .post(`/labs/${lab}/submissions`)
    .set('Authorization', `Bearer ${await token(student, 'student')}`)
    .set('Idempotency-Key', `key-${lab}-${student}`)
    .send({ language: 'cpp', source: SOURCE });
  assert.equal(res.status, 202, JSON.stringify(res.body));
  const { worker } = createWorkerContainer({
    judgeJobsRepository,
    now: () => NOW,
    evaluator: async () => ({ verdicts }),
  });
  assert.equal((await worker.runOnce())?.outcome, 'completed');
  return String(res.body.id);
}

/** @param {string} lab @param {string} sub @param {string} [role] */
const getQueue = async (lab, sub, role = 'ta') =>
  request(app)
    .get(`/labs/${lab}/review-queue`)
    .set('Authorization', `Bearer ${await token(sub, role)}`);

/** @param {string} lab @param {string} verdictId @param {unknown} body @param {string} [sub] @param {string} [role] */
const decide = async (lab, verdictId, body, sub = 'ta-a', role = 'ta') =>
  request(app)
    .put(`/labs/${lab}/review-queue/${verdictId}`)
    .set('Authorization', `Bearer ${await token(sub, role)}`)
    .send(/** @type {object} */ (body));

/** @type {Array<{ constraintId: string, verdict: 'pass' | 'violation' | 'unsure', evidence: Array<{ line: number, text: string }> }>} */
const PROPOSALS = [
  {
    constraintId: 'c1',
    verdict: 'violation',
    evidence: [{ line: 4, text: '  std::sort(a, a + 3);' }],
  },
  { constraintId: 'c2', verdict: 'unsure', evidence: [] },
];

/** @returns {Promise<{ submissionId: string, items: any[] }>} */
async function judgedLab() {
  const submissionId = await submitAndJudge('lab-a', 's-a', [...PROPOSALS]);
  const res = await getQueue('lab-a', 'ta-a');
  assert.equal(res.status, 200);
  return { submissionId, items: res.body.items };
}

describe('GET /labs/:labId/review-queue', () => {
  test('shows the guardrail reason from the default worker on the semantic constraint', async () => {
    const submission = await request(app)
      .post('/labs/lab-a/submissions')
      .set('Authorization', `Bearer ${await token('s-a', 'student')}`)
      .set('Idempotency-Key', 'guardrail-reason')
      .send({ language: 'cpp', source: SOURCE });
    assert.equal(submission.status, 202);
    const { worker } = createWorkerContainer({
      judgeJobsRepository,
      now: () => NOW,
      judge: {
        async judge({ constraints }) {
          return {
            call: null,
            verdicts: constraints.map((c) => ({
              constraintId: c.id,
              verdict: 'unsure',
              evidence: [],
              decidedBy: 'guardrail',
              reason: 'timeout',
            })),
          };
        },
      },
    });
    assert.equal((await worker.runOnce())?.outcome, 'completed');
    const queue = await getQueue('lab-a', 'ta-a');
    assert.equal(queue.status, 200);
    const row = queue.body.items.find(
      (/** @type {{constraintId:string}} */ item) => item.constraintId === 'c2',
    );
    assert.equal(row.proposal.reason, 'timeout');
  });

  test('samples three of 23 passes, keeping every violation and unsure', async () => {
    for (let index = 0; index < 13; index++) {
      const id = `sample-${index}`;
      await submissionRepository.insertIfAbsent({
        id,
        labId: 'lab-a',
        studentId: 's-a',
        language: 'cpp',
        source: SOURCE,
        status: 'queued',
        createdAt: NOW.toISOString(),
        idempotencyKey: id,
        fingerprint: id,
      });
      const { job } = await judgeJobsRepository.enqueue(id, NOW);
      await judgeJobsRepository.claimNext('review-test', NOW);
      const pass = { verdict: /** @type {const} */ ('pass'), evidence: [] };
      const verdicts =
        index === 12
          ? [PROPOSALS[1]]
          : [
              { constraintId: 'c1', ...pass },
              index === 11
                ? { ...PROPOSALS[0], constraintId: 'c2' }
                : { constraintId: 'c2', ...pass },
            ];
      await judgeJobsRepository.completeJob(job.id, id, verdicts, NOW);
    }
    const first = await getQueue('lab-a', 'ta-a');
    assert.equal(first.status, 200);
    assert.deepEqual(
      first.body.items.map(
        (
          /** @type {{ submissionId: string, constraintId: string, proposal: { verdict: string } }} */ row,
        ) => [row.submissionId, row.constraintId, row.proposal.verdict],
      ),
      [
        ['sample-0', 'c1', 'pass'],
        ['sample-11', 'c2', 'violation'],
        ['sample-12', 'c2', 'unsure'],
        ['sample-3', 'c1', 'pass'],
        ['sample-8', 'c2', 'pass'],
      ],
    );
    assert.deepEqual((await getQueue('lab-a', 'ta-a')).body, first.body);
  });

  test('pages through mandatory verdicts without repeats', async () => {
    const verdicts = Array.from({ length: 51 }, (_, index) => ({
      constraintId: `check-${index}`,
      verdict: /** @type {const} */ ('unsure'),
      evidence: [],
    }));
    await submitAndJudge('lab-a', 's-a', verdicts);
    const first = await getQueue('lab-a', 'ta-a');
    assert.equal(first.status, 200);
    assert.equal(first.body.items.length, 50);
    assert.equal(typeof first.body.nextCursor, 'string');
    const authorization = `Bearer ${await token('ta-a', 'ta')}`;
    const second = await request(app)
      .get('/labs/lab-a/review-queue')
      .query({ cursor: first.body.nextCursor })
      .set('Authorization', authorization);
    assert.equal(second.status, 200);
    assert.equal(second.body.items.length, 1);
    assert.equal(second.body.nextCursor, undefined);
    const ids = [...first.body.items, ...second.body.items].map(
      (row) => row.id,
    );
    assert.equal(new Set(ids).size, 51);
    const invalid = await request(app)
      .get('/labs/lab-a/review-queue')
      .query({ cursor: 'unknown-cursor' })
      .set('Authorization', authorization);
    assertProblem(invalid, 400, 'invalid-cursor');
  });

  test('lists every mandatory verdict with its proposal, evidence, constraint, deduction and source', async () => {
    const { submissionId, items } = await judgedLab();
    assert.equal(items.length, 2);
    const [c1, c2] = items;
    assert.equal(typeof c1.id, 'string');
    assert.deepEqual(
      { ...c1, id: undefined },
      {
        id: undefined,
        submissionId,
        studentId: 's-a',
        source: SOURCE,
        constraintId: 'c1',
        constraint: 'Do not call std::sort.',
        deduction: 3,
        proposal: {
          verdict: 'violation',
          evidence: [{ line: 4, text: '  std::sort(a, a + 3);' }],
        },
        decision: null,
      },
    );
    assert.equal(c2.constraintId, 'c2');
    assert.equal(c2.deduction, 4);
    assert.deepEqual(c2.proposal, { verdict: 'unsure', evidence: [] });
    assert.equal(c2.decision, null);
  });

  test("a lab's queue holds only its own submissions", async () => {
    await judgedLab();
    await submitAndJudge('lab-b', 's-b', [
      { constraintId: 'c1', verdict: 'pass', evidence: [] },
    ]);
    const b = await getQueue('lab-b', 'ta-b');
    assert.equal(b.body.items.length, 1);
    assert.equal(b.body.items[0].studentId, 's-b');
    assert.equal(b.body.items[0].deduction, 2);
  });

  test('an admin sees the queue, a TA of another class gets 404, a student 403', async () => {
    await judgedLab();
    assert.equal((await getQueue('lab-a', 'admin1', 'admin')).status, 200);
    assertProblem(await getQueue('lab-a', 'ta-b'), 404, 'lab-not-found');
    assertProblem(await getQueue('lab-a', 's-a', 'student'), 403, 'staff-only');
  });
});

describe('PUT /labs/:labId/review-queue/:verdictId', () => {
  test('a violation decision takes the lines from the source and the deduction from the constraint', async () => {
    const { items } = await judgedLab();
    const res = await decide('lab-a', items[1].id, {
      verdict: 'violation',
      evidenceLines: [4, 1, 4],
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.deepEqual(res.body.decision, {
      verdict: 'violation',
      evidence: [
        { line: 4, text: '  std::sort(a, a + 3);' },
        { line: 1, text: '#include <algorithm>' },
      ],
      deduction: 4,
      reviewedBy: 'ta-a',
      reviewedAt: NOW.toISOString(),
    });
    assert.deepEqual(res.body.proposal, { verdict: 'unsure', evidence: [] });

    const again = (await getQueue('lab-a', 'ta-a')).body.items[1];
    assert.deepEqual(again, res.body);
  });

  test('a pass decision gives deduction 0 and keeps the proposal', async () => {
    const { items } = await judgedLab();
    const res = await decide('lab-a', items[0].id, { verdict: 'pass' });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision.verdict, 'pass');
    assert.deepEqual(res.body.decision.evidence, []);
    assert.equal(res.body.decision.deduction, 0);
    assert.equal(res.body.proposal.verdict, 'violation');
  });

  test('sending a decision again replaces the previous one', async () => {
    const { items } = await judgedLab();
    await decide('lab-a', items[0].id, { verdict: 'pass' });
    const res = await decide('lab-a', items[0].id, {
      verdict: 'violation',
      evidenceLines: [4],
    });
    assert.equal(res.body.decision.verdict, 'violation');
    assert.equal(res.body.decision.deduction, 3);
  });

  test('an admin may decide', async () => {
    const { items } = await judgedLab();
    const res = await decide(
      'lab-a',
      items[0].id,
      { verdict: 'pass' },
      'admin1',
      'admin',
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.decision.reviewedBy, 'admin1');
  });

  test('a bad body is 400 validation-error', async () => {
    const { items } = await judgedLab();
    const id = items[0].id;
    for (const body of [
      { verdict: 'violation' },
      { verdict: 'violation', evidenceLines: [] },
      { verdict: 'unsure' },
      { verdict: 'pass', evidenceLines: [4] },
      { verdict: 'pass', deduction: 10 },
      { verdict: 'violation', evidenceLines: [1.5] },
      {},
    ]) {
      assertProblem(await decide('lab-a', id, body), 400, 'validation-error');
    }
  });

  test('a line outside the source or a blank line is 422 evidence-not-in-source', async () => {
    const { items } = await judgedLab();
    for (const line of [0, 5, 8]) {
      assertProblem(
        await decide('lab-a', items[0].id, {
          verdict: 'violation',
          evidenceLines: [line],
        }),
        422,
        'evidence-not-in-source',
      );
    }
  });

  test('a verdict of another lab, or no verdict, is 404 verdict-not-found', async () => {
    const { items } = await judgedLab();
    await submitAndJudge('lab-b', 's-b', [
      { constraintId: 'c1', verdict: 'pass', evidence: [] },
    ]);
    const otherLabVerdict = (await getQueue('lab-b', 'ta-b')).body.items[0].id;
    // ta-b may open lab-b, but the verdict of lab-a is not in it.
    assertProblem(
      await decide('lab-b', items[0].id, { verdict: 'pass' }, 'ta-b'),
      404,
      'verdict-not-found',
    );
    assertProblem(
      await decide('lab-a', otherLabVerdict, { verdict: 'pass' }),
      404,
      'verdict-not-found',
    );
    assertProblem(
      await decide('lab-a', 'no-such-verdict', { verdict: 'pass' }),
      404,
      'verdict-not-found',
    );
  });

  test('access: 401 without a token, 404 for a TA of another class, 403 for a student', async () => {
    const { items } = await judgedLab();
    const res = await request(app)
      .put(`/labs/lab-a/review-queue/${items[0].id}`)
      .send({ verdict: 'pass' });
    assertProblem(res, 401, 'unauthenticated');
    assertProblem(
      await decide('lab-a', items[0].id, { verdict: 'pass' }, 'ta-b'),
      404,
      'lab-not-found',
    );
    // The role check comes before the body: a student with a bad body still gets 403.
    assertProblem(
      await decide('lab-a', items[0].id, { verdict: 'nope' }, 's-a', 'student'),
      403,
      'staff-only',
    );
  });
});

describe('GET /labs/:labId/review-queue/:verdictId/history', () => {
  /** @param {string} verdictId @param {string} [sub] @param {string} [role] @param {string} [lab] @param {string} [cursor] */
  const history = async (
    verdictId,
    sub = 'ta-a',
    role = 'ta',
    lab = 'lab-a',
    cursor,
  ) =>
    request(app)
      .get(`/labs/${lab}/review-queue/${verdictId}/history`)
      .query(cursor === undefined ? {} : { cursor })
      .set('Authorization', `Bearer ${await token(sub, role)}`);
  const LINE_4 = [{ line: 4, text: '  std::sort(a, a + 3);' }];

  test('keeps every change: who, when, the old verdict and the new one', async () => {
    const { items } = await judgedLab();
    const id = items[1].id; // proposed as unsure
    assert.deepEqual((await history(id)).body, { items: [] });

    await decide('lab-a', id, { verdict: 'violation', evidenceLines: [4] });
    clock = new Date('2026-11-27T10:05:00.000Z');
    await decide('lab-a', id, { verdict: 'pass' }, 'admin1', 'admin');

    const res = await history(id);
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.items.map((/** @type {object} */ c) => ({
        ...c,
        id: undefined,
      })),
      [
        {
          id: undefined,
          oldVerdict: 'violation',
          oldEvidence: LINE_4,
          newVerdict: 'pass',
          newEvidence: [],
          changedBy: 'admin1',
          changedAt: clock.toISOString(),
        },
        {
          id: undefined,
          oldVerdict: 'unsure',
          oldEvidence: [],
          newVerdict: 'violation',
          newEvidence: LINE_4,
          changedBy: 'ta-a',
          changedAt: NOW.toISOString(),
        },
      ],
    );
    assert.deepEqual((await history(items[0].id)).body, { items: [] });
  });

  test('a repeated request adds nothing; other lines or another person do', async () => {
    const { items } = await judgedLab();
    const id = items[0].id;
    const body = { verdict: 'violation', evidenceLines: [4] };
    await decide('lab-a', id, body);
    await decide('lab-a', id, body);
    assert.equal((await history(id)).body.items.length, 1);
    await decide('lab-a', id, { ...body, evidenceLines: [1, 4] });
    assert.equal((await history(id)).body.items.length, 2);
    await decide(
      'lab-a',
      id,
      { ...body, evidenceLines: [1, 4] },
      'admin1',
      'admin',
    );
    assert.equal((await history(id)).body.items.length, 3);
  });

  test('a refused decision leaves no entry, and the history stays readable after publishing', async () => {
    const { items } = await judgedLab();
    const id = items[0].id;
    await decide('lab-a', id, { verdict: 'violation', evidenceLines: [5] });
    assert.deepEqual((await history(id)).body, { items: [] });
    for (const row of items) await decide('lab-a', row.id, { verdict: 'pass' });
    clock = AFTER_DEADLINE;
    const published = await request(app)
      .post('/labs/lab-a/publish')
      .set('Authorization', `Bearer ${await token('ta-a', 'ta')}`)
      .set('Idempotency-Key', 'history-publish');
    assert.equal(published.status, 200);
    assertProblem(
      await decide('lab-a', id, { verdict: 'violation', evidenceLines: [4] }),
      409,
      'lab-published',
    );
    assert.equal((await history(id)).body.items.length, 1);
  });

  test('pages with a cursor, newest first', async () => {
    const { items } = await judgedLab();
    const id = items[0].id;
    for (let i = 0; i < 51; i++) {
      await decide(
        'lab-a',
        id,
        i % 2
          ? { verdict: 'pass' }
          : { verdict: 'violation', evidenceLines: [4] },
      );
    }
    const first = (await history(id)).body;
    assert.equal(first.items.length, 50);
    const second = (await history(id, 'ta-a', 'ta', 'lab-a', first.nextCursor))
      .body;
    assert.equal(second.items.length, 1);
    assert.equal(second.nextCursor, undefined);
    assertProblem(
      await history(id, 'ta-a', 'ta', 'lab-a', 'nope'),
      400,
      'invalid-cursor',
    );
  });

  test('access: 401, 404 for a TA of another class, 403 for a student, 404 for a verdict of another lab', async () => {
    const { items } = await judgedLab();
    const id = items[0].id;
    await decide('lab-a', id, { verdict: 'pass' });
    assertProblem(
      await request(app).get(`/labs/lab-a/review-queue/${id}/history`),
      401,
      'unauthenticated',
    );
    assertProblem(await history(id, 'ta-b'), 404, 'lab-not-found');
    assertProblem(await history(id, 's-b', 'student'), 404, 'lab-not-found');
    assertProblem(await history(id, 's-a', 'student'), 403, 'staff-only');
    assertProblem(
      await history(id, 'ta-b', 'ta', 'lab-b'),
      404,
      'verdict-not-found',
    );
    assertProblem(await history('none'), 404, 'verdict-not-found');
  });
});

describe('the human gate: a student never sees a verdict or a deduction', () => {
  test('before and after the TA decides, the submission shows only its status', async () => {
    const { submissionId, items } = await judgedLab();
    const studentAuth = `Bearer ${await token('s-a', 'student')}`;
    /** @returns {Promise<import('supertest').Response>} */
    const asStudent = () =>
      request(app)
        .get(`/submissions/${submissionId}`)
        .set('Authorization', studentAuth);

    const before = await asStudent();
    assert.equal(before.status, 200);
    assert.deepEqual(Object.keys(before.body).sort(), [
      'createdAt',
      'id',
      'labId',
      'language',
      'status',
      'studentId',
    ]);
    assert.equal(before.body.status, 'judged');

    const decided = await decide('lab-a', items[0].id, {
      verdict: 'violation',
      evidenceLines: [4],
    });
    assert.equal(decided.body.decision.deduction, 3);

    const after = await asStudent();
    assert.deepEqual(after.body, before.body);
    const text = JSON.stringify(after.body);
    for (const word of ['violation', 'deduction', 'evidence', 'std::sort']) {
      assert.equal(text.includes(word), false, word);
    }
  });
});

describe('POST /labs/:labId/publish', () => {
  /** @param {string} [user] @param {string} [role] @param {string} [key] */
  async function publish(user = 'ta-a', role = 'ta', key = 'pub-1') {
    return request(app)
      .post('/labs/lab-a/publish')
      .set('Authorization', `Bearer ${await token(user, role)}`)
      .set('Idempotency-Key', key);
  }

  test('requires authentication, class access, staff and an idempotency key', async () => {
    assertProblem(
      await request(app).post('/labs/lab-a/publish'),
      401,
      'unauthenticated',
    );
    assertProblem(await publish('ta-b'), 404, 'lab-not-found');
    assertProblem(await publish('s-a', 'student'), 403, 'staff-only');
    assertProblem(
      await request(app)
        .post('/labs/lab-a/publish')
        .set('Authorization', `Bearer ${await token('ta-a', 'ta')}`),
      400,
      'idempotency-key-missing',
    );
  });

  test('is refused while students can still submit, even with nothing to review', async () => {
    assertProblem(await publish(), 409, 'lab-still-open');
    clock = AFTER_DEADLINE;
    assert.equal((await publish()).status, 200);
  });

  test('is refused while a submission is still in the queue', async () => {
    const res = await request(app)
      .post('/labs/lab-a/submissions')
      .set('Authorization', `Bearer ${await token('s-a', 'student')}`)
      .set('Idempotency-Key', 'unjudged')
      .send({ language: 'cpp', source: SOURCE });
    assert.equal(res.status, 202);
    clock = AFTER_DEADLINE;
    assertProblem(await publish(), 409, 'judging-pending');
  });

  test('checks pending reviews beyond page one', async () => {
    await submitAndJudge(
      'lab-a',
      's-a',
      Array.from({ length: 51 }, (_, i) => ({
        constraintId: `c${i}`,
        verdict: 'unsure',
        evidence: [],
      })),
    );
    const page = await getQueue('lab-a', 'ta-a');
    for (const row of page.body.items) {
      assert.equal(
        (await decide('lab-a', row.id, { verdict: 'pass' })).status,
        200,
      );
    }
    clock = AFTER_DEADLINE;
    assertProblem(await publish(), 409, 'review-pending');
  });

  test('publishes only reviewed deductions, and replays the frozen result', async () => {
    const { submissionId, items } = await judgedLab();
    clock = AFTER_DEADLINE;
    assertProblem(await publish(), 409, 'review-pending');
    for (const row of items) {
      assert.equal(
        (
          await decide(
            'lab-a',
            row.id,
            row.constraintId === 'c1'
              ? { verdict: 'violation', evidenceLines: [4] }
              : { verdict: 'pass' },
          )
        ).status,
        200,
      );
    }
    const [a, b] = await Promise.all([publish(), publish()]);
    for (const res of [a, b]) {
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        labId: 'lab-a',
        publishedAt: AFTER_DEADLINE.toISOString(),
      });
    }
    assert.equal(
      [a, b].filter((res) => res.headers['idempotent-replayed'] === 'true')
        .length,
      1,
    );
    assertProblem(
      await decide('lab-a', items[0].id, { verdict: 'pass' }),
      409,
      'lab-published',
    );
    // A new key later on changes nothing either: a lab is published once (FAQ-12).
    clock = new Date('2026-12-01T00:00:00.000Z');
    for (const key of ['pub-1', 'pub-2']) {
      const replay = await publish('ta-a', 'ta', key);
      assert.equal(replay.status, 200);
      assert.equal(replay.headers['idempotent-replayed'], 'true');
      assert.equal(replay.body.publishedAt, AFTER_DEADLINE.toISOString());
    }
    const visible = await request(app)
      .get(`/submissions/${submissionId}`)
      .set('Authorization', `Bearer ${await token('s-a', 'student')}`);
    assert.equal(visible.body.deduction, 3);
  });
});
