// docs/contract/appeals.md, publish-lab.md and labs-and-submission-status.md sections 3-5.
// The same cases run on the in-memory and on the PostgreSQL repositories.
import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { SignJWT } from 'jose';

export const SECRET = 'test-secret-not-a-real-one-0123456789';
export const DEADLINE = new Date('2026-11-28T00:00:00.000Z');
const BEFORE = new Date('2026-11-27T10:00:00.000Z');
const PUBLISHED = new Date('2026-11-28T09:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;
const SOURCE =
  '#include <algorithm>\nint main() {\n  std::sort(a, a + 3);\n  return 0;\n}\n';

export const CONSTRAINTS = [
  { id: 'c1', text: 'Do not call std::sort.', deduction: 3 },
  { id: 'c2', text: 'Write the merge step yourself.', deduction: 4 },
  { id: 'c3', text: 'Use recursion.', deduction: 5 },
];

/** @param {string} sub @param {string} role */
export const tokenFor = (sub, role) =>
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
  assert.equal(res.body.type, `https://leettkob.dev/problems/${slug}`);
  assert.equal(res.body.status, status);
  assert.equal(typeof res.body.title, 'string');
}

/** @param {string} constraintId @param {'pass' | 'violation' | 'unsure'} verdict */
const proposal = (constraintId, verdict) => ({
  constraintId,
  verdict,
  evidence:
    verdict === 'violation'
      ? [{ line: 3, text: '  std::sort(a, a + 3);' }]
      : [],
});

/**
 * @typedef {{
 *   app: import('express').Express,
 *   judge: (evaluation: any) => Promise<void>,
 *   changed: () => void,
 * }} Fixture `judge` runs one worker job; `changed` wakes the event streams when the
 *   store cannot do it by itself.
 */

/**
 * @param {string} name
 * @param {(now: () => Date) => Promise<Fixture>} build users: ta-a and s-1, s-2 in class-a
 *   (lab-a), ta-b in class-b, admin1
 * @param {{ skip?: boolean }} [opts]
 */
export function appealsSuite(name, build, opts = {}) {
  describe(name, opts, () => {
    let clock = BEFORE;
    /** @type {Fixture} */
    let fx;

    beforeEach(async () => {
      clock = BEFORE;
      fx = await build(() => clock);
    });

    /**
     * @param {'get' | 'post' | 'put'} method @param {string} path
     * @param {string} user @param {object} [body] @param {Record<string, string>} [headers]
     */
    async function call(method, path, user, body, headers = {}) {
      const role = user.startsWith('s-')
        ? 'student'
        : user.startsWith('ta')
          ? 'ta'
          : 'admin';
      const agent = request(fx.app);
      const req = agent[method](path)
        .set('Authorization', `Bearer ${await tokenFor(user, role)}`)
        .set(headers);
      return body === undefined ? req : req.send(body);
    }

    let keys = 0;
    /** @param {string} student @param {object} evaluation */
    async function submit(student, evaluation) {
      const res = await call(
        'post',
        '/labs/lab-a/submissions',
        student,
        { language: 'cpp', source: SOURCE },
        { 'Idempotency-Key': `k-${++keys}` },
      );
      assert.equal(res.status, 202, JSON.stringify(res.body));
      await fx.judge(evaluation);
      return String(res.body.id);
    }

    const publish = () =>
      call('post', '/labs/lab-a/publish', 'ta-a', undefined, {
        'Idempotency-Key': `pub-${++keys}`,
      });

    /**
     * Decides every queue item: a constraint in `violations` is a violation.
     * @param {string[]} violations
     */
    async function review(violations) {
      const queue = await call('get', '/labs/lab-a/review-queue', 'ta-a');
      for (const item of queue.body.items) {
        const res = await call(
          'put',
          `/labs/lab-a/review-queue/${item.id}`,
          'ta-a',
          violations.includes(item.constraintId)
            ? { verdict: 'violation', evidenceLines: [3] }
            : { verdict: 'pass' },
        );
        assert.equal(res.status, 200, JSON.stringify(res.body));
      }
      return queue.body.items;
    }

    /**
     * s-1 is compliant; s-2 loses c1 (3) and c2 (4), while c3 is an unsure the TA passes.
     * @param {string[]} [violations]
     */
    async function publishedLab(violations = ['c1', 'c2']) {
      const good = await submit('s-1', {
        accepted: true,
        verdicts: CONSTRAINTS.map((c) => proposal(c.id, 'pass')),
      });
      const bad = await submit('s-2', {
        accepted: true,
        verdicts: [
          proposal('c1', 'violation'),
          proposal('c2', 'violation'),
          proposal('c3', 'unsure'),
        ],
      });
      const queue = await call('get', '/labs/lab-a/review-queue', 'ta-a');
      /** @type {any[]} */
      const items = queue.body.items;
      for (const item of items) {
        const violated =
          item.submissionId === bad && violations.includes(item.constraintId);
        const res = await call(
          'put',
          `/labs/lab-a/review-queue/${item.id}`,
          'ta-a',
          violated
            ? { verdict: 'violation', evidenceLines: [3] }
            : { verdict: 'pass' },
        );
        assert.equal(res.status, 200, JSON.stringify(res.body));
      }
      clock = PUBLISHED;
      const res = await publish();
      assert.equal(res.status, 200, JSON.stringify(res.body));
      /** @param {string} c */
      const verdict = (c) =>
        items.find((i) => i.submissionId === bad && i.constraintId === c).id;
      return { good, bad, verdict };
    }

    /** @param {string} id @param {string} user */
    const read = async (id, user) =>
      (await call('get', `/submissions/${id}`, user)).body;

    describe('the published result', () => {
      test('the student reads the mark and each confirmed deduction, and nothing else (FAQ-08)', async () => {
        const { good, bad, verdict } = await publishedLab();
        const mine = await read(bad, 's-2');
        assert.equal(mine.deduction, 7);
        assert.deepEqual(mine.result, {
          publishedAt: PUBLISHED.toISOString(),
          appealUntil: new Date(PUBLISHED.getTime() + 7 * DAY).toISOString(),
          graded: true,
          mark: 3,
          deductions: CONSTRAINTS.slice(0, 2).map((c) => ({
            verdictId: verdict(c.id),
            constraintId: c.id,
            constraint: c.text,
            deduction: c.deduction,
            evidence: [{ line: 3, text: '  std::sort(a, a + 3);' }],
            active: true,
            appeal: null,
          })),
          changes: [],
        });
        const text = JSON.stringify(mine);
        for (const word of ['unsure', 'proposal', '"c3"', 'int main', 'sample'])
          assert.equal(text.includes(word), false, word);

        const clean = await read(good, 's-1');
        assert.equal(clean.result.mark, 10);
        assert.deepEqual(clean.result.deductions, []);
        assert.equal(JSON.stringify(clean).includes('verdictId'), false);
      });

      test('a proposal the TA rejected is not shown', async () => {
        const { bad } = await publishedLab(['c1']);
        const { result } = await read(bad, 's-2');
        assert.equal(result.mark, 7);
        assert.deepEqual(
          result.deductions.map((/** @type {any} */ d) => d.constraintId),
          ['c1'],
        );
      });

      test('deductions above 10 stop at 0 (FAQ-11)', async () => {
        const { bad } = await publishedLab(['c1', 'c2', 'c3']);
        assert.equal((await read(bad, 's-2')).result.mark, 0);
      });

      test('a submission that fails a test gets 0, not 10 (FAQ-04)', async () => {
        const id = await submit('s-1', { accepted: false, verdicts: [] });
        const before = await read(id, 's-1');
        assert.equal(before.accepted, false);
        assert.equal('result' in before, false);
        clock = PUBLISHED;
        assert.equal((await publish()).status, 200);
        const after = await read(id, 's-1');
        assert.equal(after.result.mark, 0);
        assert.deepEqual(after.result.deductions, []);
      });

      test('no recorded test result is not a pass: 0, until a TA corrects it', async () => {
        const id = await submit('s-1', { accepted: null, verdicts: [] });
        clock = PUBLISHED;
        await publish();
        const { result } = await read(id, 's-1');
        assert.equal(result.mark, 0);
      });

      test('only the last submission is graded (FAQ-02)', async () => {
        const first = await submit('s-1', { accepted: false, verdicts: [] });
        clock = new Date(BEFORE.getTime() + 60_000);
        const last = await submit('s-1', { accepted: true, verdicts: [] });
        clock = PUBLISHED;
        await publish();
        assert.equal((await read(first, 's-1')).result.graded, false);
        assert.equal((await read(last, 's-1')).result.graded, true);
        const results = await call('get', '/labs/lab-a/results', 'ta-a');
        assert.deepEqual(
          results.body.items.map((/** @type {any} */ i) => i.submissionId),
          [last],
        );
        const mine = await call('get', '/labs/lab-a/submissions/mine', 's-1');
        assert.deepEqual(
          mine.body.items.map((/** @type {any} */ i) => i.id),
          [last, first],
        );
        assert.deepEqual(Object.keys(mine.body.items[0]).sort(), [
          'createdAt',
          'id',
          'status',
        ]);
      });
    });

    describe('POST /submissions/:id/appeals', () => {
      /** @param {string} id @param {string} user @param {object} body */
      const appeal = (id, user, body) =>
        call('post', `/submissions/${id}/appeals`, user, body);

      test('is refused before publishing, whatever the body', async () => {
        const id = await submit('s-2', {
          accepted: true,
          verdicts: [proposal('c1', 'violation')],
        });
        const items = await review(['c1']);
        for (const body of [{}, { verdictId: items[0].id, reason: 'Why?' }])
          assertProblem(
            await appeal(id, 's-2', body),
            409,
            'lab-not-published',
          );
      });

      test('is created once, pending, and the student sees it', async () => {
        const { bad, verdict } = await publishedLab();
        const body = { verdictId: verdict('c1'), reason: '  I wrote it.  ' };
        const res = await appeal(bad, 's-2', body);
        assert.equal(res.status, 201, JSON.stringify(res.body));
        assert.equal(typeof res.body.id, 'string');
        assert.deepEqual(
          { ...res.body, id: undefined },
          {
            id: undefined,
            status: 'pending',
            reason: 'I wrote it.',
            createdAt: PUBLISHED.toISOString(),
            decidedBy: null,
            decidedAt: null,
            decisionReason: null,
          },
        );
        assertProblem(await appeal(bad, 's-2', body), 409, 'appeal-exists');
        const { result } = await read(bad, 's-2');
        assert.deepEqual(result.deductions[0].appeal, res.body);
        assert.equal(result.mark, 3);
      });

      test('two appeals sent at once create one', async () => {
        const { bad, verdict } = await publishedLab();
        const body = { verdictId: verdict('c1'), reason: 'Please look.' };
        const both = await Promise.all([
          appeal(bad, 's-2', body),
          appeal(bad, 's-2', body),
        ]);
        assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
      });

      test("another student's submission is 404, a TA is 403, no token is 401", async () => {
        const { bad, verdict } = await publishedLab();
        const body = { verdictId: verdict('c1'), reason: 'Not mine.' };
        assertProblem(
          await appeal(bad, 's-1', body),
          404,
          'submission-not-found',
        );
        assertProblem(
          await appeal('no-such-id', 's-1', body),
          404,
          'submission-not-found',
        );
        assertProblem(await appeal(bad, 'ta-a', body), 403, 'student-only');
        assertProblem(
          await request(fx.app).post(`/submissions/${bad}/appeals`).send(body),
          401,
          'unauthenticated',
        );
      });

      test('closes 7 days after publishing (FAQ-13)', async () => {
        const { bad, verdict } = await publishedLab();
        clock = new Date(PUBLISHED.getTime() + 7 * DAY + 1);
        assertProblem(
          await appeal(bad, 's-2', { verdictId: verdict('c1'), reason: 'x' }),
          409,
          'appeal-window-closed',
        );
        clock = new Date(PUBLISHED.getTime() + 7 * DAY);
        assert.equal(
          (await appeal(bad, 's-2', { verdictId: verdict('c1'), reason: 'x' }))
            .status,
          201,
        );
      });

      test('needs a reason, and a confirmed deduction', async () => {
        const { bad, verdict } = await publishedLab();
        for (const body of [
          { verdictId: verdict('c1') },
          { verdictId: verdict('c1'), reason: '   ' },
          { reason: 'x' },
          { verdictId: verdict('c1'), reason: 'x', mark: 10 },
        ])
          assertProblem(
            await appeal(bad, 's-2', body),
            400,
            'validation-error',
          );
        // The unsure the TA passed must look the same as an id that does not exist.
        const passed = await appeal(bad, 's-2', {
          verdictId: verdict('c3'),
          reason: 'x',
        });
        const missing = await appeal(bad, 's-2', {
          verdictId: 'nope',
          reason: 'x',
        });
        assertProblem(passed, 409, 'not-a-deduction');
        assert.deepEqual(passed.body, missing.body);
      });
    });

    describe('deciding an appeal', () => {
      async function appealed(constraint = 'c1', violations = ['c1', 'c2']) {
        const lab = await publishedLab(violations);
        const res = await call(
          'post',
          `/submissions/${lab.bad}/appeals`,
          's-2',
          { verdictId: lab.verdict(constraint), reason: 'I wrote it.' },
        );
        assert.equal(res.status, 201);
        return { ...lab, appealId: String(res.body.id) };
      }

      /** @param {string} appealId @param {object} body @param {string} [user] */
      const decide = (appealId, body, user = 'ta-a') =>
        call('post', `/labs/lab-a/appeals/${appealId}/decision`, user, body);

      test('accepting raises the mark and records who, when and why', async () => {
        const { bad, appealId } = await appealed();
        clock = new Date(PUBLISHED.getTime() + DAY);
        const res = await decide(appealId, {
          decision: 'accepted',
          reason: 'The call is in a comment.',
        });
        assert.equal(res.status, 200, JSON.stringify(res.body));
        assert.equal(res.body.mark, 6);
        const { result, deduction } = await read(bad, 's-2');
        assert.equal(result.mark, 6);
        assert.equal(deduction, 4);
        const [c1, c2] = result.deductions;
        assert.equal(c1.active, false);
        assert.equal(c2.active, true);
        assert.equal(c1.appeal.status, 'accepted');
        assert.equal(c1.appeal.decidedBy, 'ta-a');
        assert.equal(c1.appeal.decidedAt, clock.toISOString());
        assert.equal(c1.appeal.decisionReason, 'The call is in a comment.');
        assert.deepEqual(result.changes, [
          {
            kind: 'appeal',
            oldMark: 3,
            newMark: 6,
            reason: 'The call is in a comment.',
            changedBy: 'ta-a',
            changedAt: clock.toISOString(),
          },
        ]);
      });

      test('accepting recomputes the FAQ-11 formula when deductions passed 10', async () => {
        // 3 + 4 + 5 = 12 gives 0; without c1 it is 9, so the mark is 1, not 3.
        const { bad, appealId } = await appealed('c1', ['c1', 'c2', 'c3']);
        await decide(appealId, { decision: 'accepted', reason: 'Right.' });
        assert.equal((await read(bad, 's-2')).result.mark, 1);
      });

      test('rejecting keeps the mark, shows the reason, and is final (FAQ-14)', async () => {
        const { bad, verdict, appealId } = await appealed();
        const res = await decide(appealId, {
          decision: 'rejected',
          reason: 'Line 3 calls it.',
        });
        assert.equal(res.status, 200);
        const { result } = await read(bad, 's-2');
        assert.equal(result.mark, 3);
        assert.deepEqual(result.changes, []);
        assert.equal(result.deductions[0].appeal.status, 'rejected');
        assert.equal(
          result.deductions[0].appeal.decisionReason,
          'Line 3 calls it.',
        );
        assertProblem(
          await decide(appealId, { decision: 'accepted', reason: 'Oops.' }),
          409,
          'appeal-decided',
        );
        assertProblem(
          await call('post', `/submissions/${bad}/appeals`, 's-2', {
            verdictId: verdict('c1'),
            reason: 'Again.',
          }),
          409,
          'appeal-exists',
        );
      });

      test('two TAs deciding at once: one wins, the mark changes once', async () => {
        const { bad, appealId } = await appealed();
        const body = { decision: 'accepted', reason: 'Fine.' };
        const both = await Promise.all([
          decide(appealId, body),
          decide(appealId, body, 'admin1'),
        ]);
        assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
        const { result } = await read(bad, 's-2');
        assert.equal(result.mark, 6);
        assert.equal(result.changes.length, 1);
      });

      test('a reason is required both ways', async () => {
        const { appealId } = await appealed();
        for (const body of [
          { decision: 'accepted' },
          { decision: 'rejected', reason: ' ' },
          { decision: 'reopened', reason: 'x' },
        ])
          assertProblem(await decide(appealId, body), 400, 'validation-error');
      });

      test('access: other class 404, student 403, unknown appeal 404', async () => {
        const { appealId } = await appealed();
        const body = { decision: 'accepted', reason: 'x' };
        assertProblem(
          await decide(appealId, body, 'ta-b'),
          404,
          'lab-not-found',
        );
        assertProblem(await decide(appealId, body, 's-2'), 403, 'staff-only');
        assertProblem(await decide('nope', body), 404, 'appeal-not-found');
        for (const path of ['appeals', 'results']) {
          assertProblem(
            await call('get', `/labs/lab-a/${path}`, 'ta-b'),
            404,
            'lab-not-found',
          );
          assertProblem(
            await call('get', `/labs/lab-a/${path}`, 's-2'),
            403,
            'staff-only',
          );
        }
      });

      test('the TA lists appeals with the evidence and filters them', async () => {
        const { bad, appealId } = await appealed();
        const all = await call('get', '/labs/lab-a/appeals', 'ta-a');
        assert.equal(all.body.items.length, 1);
        const [item] = all.body.items;
        assert.equal(item.id, appealId);
        assert.equal(item.submissionId, bad);
        assert.equal(item.studentId, 's-2');
        assert.equal(item.constraint, CONSTRAINTS[0].text);
        assert.equal(item.source, SOURCE);
        assert.equal(item.mark, 3);
        assert.deepEqual(item.evidence, [
          { line: 3, text: '  std::sort(a, a + 3);' },
        ]);
        const done = await call(
          'get',
          '/labs/lab-a/appeals?status=accepted',
          'ta-a',
        );
        assert.deepEqual(done.body.items, []);
        // The count is for the lab, not for the filter.
        assert.equal(done.body.pendingCount, 1);
        assertProblem(
          await call('get', '/labs/lab-a/appeals?status=open', 'ta-a'),
          400,
          'validation-error',
        );
        assertProblem(
          await call('get', '/labs/lab-a/appeals?cursor=nope', 'ta-a'),
          400,
          'invalid-cursor',
        );
      });
    });

    describe('POST /labs/:labId/results/:submissionId/corrections', () => {
      /** @param {string} id @param {object} body @param {string} [user] */
      const correct = (id, body, user = 'ta-a', key = `c-${++keys}`) =>
        call('post', `/labs/lab-a/results/${id}/corrections`, user, body, {
          'Idempotency-Key': key,
        });

      test('a late retry does not overwrite a newer correction', async () => {
        const { bad } = await publishedLab();
        const a = { mark: 8, reason: 'First.' };
        assert.equal((await correct(bad, a, 'ta-a', 'key-a')).status, 200);
        await correct(bad, { mark: 9, reason: 'Second.' });
        const retry = await correct(bad, a, 'ta-a', 'key-a');
        assert.equal(retry.status, 200, JSON.stringify(retry.body));
        assert.equal(retry.headers['idempotent-replayed'], 'true');
        assert.equal(retry.body.mark, 9);
        const { result } = await read(bad, 's-2');
        assert.equal(result.mark, 9);
        assert.equal(result.changes.length, 2);
        assert.equal(JSON.stringify(result).includes('key-a'), false);
        assertProblem(
          await correct(bad, { ...a, mark: 7 }, 'ta-a', 'key-a'),
          422,
          'idempotency-key-reused',
        );
      });

      test('the same correction sent twice at once is stored once', async () => {
        const { bad } = await publishedLab();
        const body = { mark: 8, reason: 'x' };
        const both = await Promise.all([
          correct(bad, body, 'ta-a', 'twice'),
          correct(bad, body, 'ta-a', 'twice'),
        ]);
        assert.deepEqual(
          both.map((r) => r.status),
          [200, 200],
        );
        assert.equal((await read(bad, 's-2')).result.changes.length, 1);
      });

      test('needs an Idempotency-Key', async () => {
        const { bad } = await publishedLab();
        assertProblem(
          await call('post', `/labs/lab-a/results/${bad}/corrections`, 'ta-a', {
            mark: 8,
            reason: 'x',
          }),
          400,
          'idempotency-key-missing',
        );
      });

      test('changes the mark, keeps the old one, and the student sees why', async () => {
        const { bad } = await publishedLab();
        const res = await correct(bad, { mark: 5.5, reason: 'Regraded c2.' });
        assert.equal(res.status, 200, JSON.stringify(res.body));
        assert.equal(res.body.studentId, 's-2');
        const { result } = await read(bad, 's-2');
        assert.equal(result.mark, 5.5);
        assert.deepEqual(result.changes, [
          {
            kind: 'correction',
            oldMark: 3,
            newMark: 5.5,
            reason: 'Regraded c2.',
            changedBy: 'ta-a',
            changedAt: PUBLISHED.toISOString(),
          },
        ]);
        assertProblem(
          await correct(bad, { mark: 5.5, reason: 'Regraded c2.' }),
          409,
          'mark-unchanged',
        );
      });

      test('an appeal accepted after a correction adds to the corrected mark', async () => {
        const { bad, verdict } = await publishedLab();
        await correct(bad, { mark: 2, reason: 'Late.' });
        const appeal = await call(
          'post',
          `/submissions/${bad}/appeals`,
          's-2',
          {
            verdictId: verdict('c1'),
            reason: 'x',
          },
        );
        await call(
          'post',
          `/labs/lab-a/appeals/${appeal.body.id}/decision`,
          'ta-a',
          { decision: 'accepted', reason: 'Yes.' },
        );
        const { result } = await read(bad, 's-2');
        assert.equal(result.mark, 5);
        assert.equal(result.changes.length, 2);
      });

      test('is refused before publishing, for bad input and for others', async () => {
        const early = await submit('s-1', { accepted: true, verdicts: [] });
        assertProblem(
          await correct(early, { mark: 5, reason: 'x' }),
          409,
          'lab-not-published',
        );
        assertProblem(
          await call('get', '/labs/lab-a/results', 'ta-a'),
          409,
          'lab-not-published',
        );
        for (const body of [
          { mark: 5 },
          { mark: 11, reason: 'x' },
          { mark: -1, reason: 'x' },
          { mark: 1.234, reason: 'x' },
          { mark: '5', reason: 'x' },
          { mark: 5, reason: '' },
        ])
          assertProblem(await correct(early, body), 400, 'validation-error');
        const body = { mark: 5, reason: 'x' };
        assertProblem(await correct(early, body, 'ta-b'), 404, 'lab-not-found');
        assertProblem(await correct(early, body, 's-1'), 403, 'staff-only');
        assertProblem(await correct('nope', body), 404, 'submission-not-found');
      });
    });

    describe('GET /submissions/:id/events', () => {
      /** @type {import('node:http').Server} */
      let server;
      const abort = { current: new AbortController() };

      beforeEach(async () => {
        abort.current = new AbortController();
        await new Promise((done) => {
          server = fx.app.listen(0, () => done(undefined));
        });
      });
      afterEach(async () => {
        abort.current.abort();
        server.closeAllConnections();
        await new Promise((done) => server.close(done));
      });

      /** @param {string} id @param {string} user */
      async function open(id, user) {
        const { port } = /** @type {import('node:net').AddressInfo} */ (
          server.address()
        );
        const res = await fetch(
          `http://127.0.0.1:${port}/submissions/${id}/events`,
          {
            headers: {
              Authorization: `Bearer ${await tokenFor(user, 'student')}`,
            },
            signal: abort.current.signal,
          },
        );
        const reader = res.body
          ?.pipeThrough(new TextDecoderStream())
          .getReader();
        let buffer = '';
        /** The next event's data, or a failure after 5 s. */
        const next = async () => {
          const timeout = AbortSignal.timeout(5000);
          for (;;) {
            const end = buffer.indexOf('\n\n');
            if (end >= 0) {
              const block = buffer.slice(0, end);
              buffer = buffer.slice(end + 2);
              if (block.startsWith(':')) continue;
              assert.match(block, /^event: submission\ndata: /);
              return JSON.parse(block.split('\ndata: ')[1]);
            }
            const chunk = await Promise.race([
              reader?.read(),
              new Promise((_, reject) => {
                timeout.addEventListener('abort', () =>
                  reject(new Error('no event within 5 s')),
                );
              }),
            ]);
            buffer += /** @type {any} */ (chunk).value ?? '';
          }
        };
        return { res, next };
      }

      test('pushes judging, publishing and the appeal decision on one stream', async () => {
        const sent = await call(
          'post',
          '/labs/lab-a/submissions',
          's-2',
          { language: 'cpp', source: SOURCE },
          { 'Idempotency-Key': 'sse' },
        );
        const id = sent.body.id;
        const { res, next } = await open(id, 's-2');
        assert.equal(res.status, 200);
        assert.match(
          String(res.headers.get('content-type')),
          /^text\/event-stream/,
        );
        assert.equal((await next()).status, 'queued');

        await fx.judge({
          accepted: true,
          verdicts: [proposal('c1', 'violation')],
        });
        fx.changed();
        let event = await next();
        if (event.status === 'running') event = await next();
        assert.equal(event.status, 'judged');
        assert.equal(event.accepted, true);
        assert.equal(JSON.stringify(event).includes('deduction'), false);

        const items = await review(['c1']);
        clock = PUBLISHED;
        assert.equal((await publish()).status, 200);
        fx.changed();
        event = await next();
        assert.equal(event.result.mark, 7);

        const appeal = await call('post', `/submissions/${id}/appeals`, 's-2', {
          verdictId: items[0].id,
          reason: 'x',
        });
        fx.changed();
        event = await next();
        assert.equal(event.result.deductions[0].appeal.status, 'pending');

        await call(
          'post',
          `/labs/lab-a/appeals/${appeal.body.id}/decision`,
          'ta-a',
          { decision: 'accepted', reason: 'Yes.' },
        );
        fx.changed();
        event = await next();
        assert.equal(event.result.mark, 10);
        assert.equal(event.result.deductions[0].appeal.status, 'accepted');
      });

      test('another student gets the same 404 as for a missing id, not a stream', async () => {
        const id = await submit('s-2', { accepted: true, verdicts: [] });
        assertProblem(
          await call('get', `/submissions/${id}/events`, 's-1'),
          404,
          'submission-not-found',
        );
        assertProblem(
          await request(fx.app).get(`/submissions/${id}/events`),
          401,
          'unauthenticated',
        );
      });
    });
  });
}
