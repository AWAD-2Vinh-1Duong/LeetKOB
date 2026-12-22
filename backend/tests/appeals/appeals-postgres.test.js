// Skipped without DATABASE_URL. The events come from the database triggers here.
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createWorkerContainer } from '../../src/container.js';
import { createPool } from '../../src/shared/db.js';
import {
  appealsSuite,
  CONSTRAINTS,
  DEADLINE,
  SECRET,
  tokenFor,
} from './appeals-suite.js';

const url = process.env.DATABASE_URL;
const pool = url ? createPool(url) : null;
after(() => pool?.end());

/** @param {import('pg').Pool} pool */
async function seed(pool) {
  await pool.query('TRUNCATE TABLE labs, classes, users CASCADE');
  await pool.query(`
      INSERT INTO users (id, email, password_hash, role) VALUES
        ('s-1', 's-1@t.local', 'hash', 'student'),
        ('s-2', 's-2@t.local', 'hash', 'student'),
        ('ta-a', 'ta-a@t.local', 'hash', 'ta'),
        ('ta-b', 'ta-b@t.local', 'hash', 'ta'),
        ('admin1', 'admin1@t.local', 'hash', 'admin');
      INSERT INTO classes (id, name) VALUES ('class-a', 'A'), ('class-b', 'B');
      INSERT INTO class_enrollments (class_id, student_id)
        VALUES ('class-a', 's-1'), ('class-a', 's-2');
      INSERT INTO class_staff (class_id, user_id)
        VALUES ('class-a', 'ta-a'), ('class-b', 'ta-b');
    `);
  await pool.query(
    `INSERT INTO labs (id, class_id, title, statement, tests, constraints, deadline)
       VALUES ('lab-a', 'class-a', 'Merge sort', 'Sort it.', '[]'::jsonb, $1::jsonb, $2)`,
    [JSON.stringify(CONSTRAINTS), DEADLINE],
  );
}

appealsSuite(
  'appeals (PostgreSQL)',
  async (now) => {
    if (!pool) throw new Error('DATABASE_URL is required');
    await seed(pool);
    return {
      app: createApp({ jwtSecret: SECRET, now, pool }),
      judge: async (evaluation) => {
        const { worker } = createWorkerContainer({
          pool,
          now,
          evaluator: async () => evaluation,
        });
        assert.equal((await worker.runOnce())?.outcome, 'completed');
      },
      changed: () => {},
    };
  },
  { skip: !pool },
);

/**
 * The same pool, but `hook` runs once, just before the first statement matching `pattern`:
 * a second request or a worker that lands exactly there.
 * @param {import('pg').Pool} real
 * @param {RegExp} pattern
 * @param {() => Promise<unknown>} hook
 */
function interleave(real, pattern, hook) {
  const state = { fired: false };
  /** @template {object} T @param {T} target @returns {T} */
  const wrap = (target) =>
    new Proxy(target, {
      get(obj, key) {
        const value = Reflect.get(obj, key);
        if (typeof value !== 'function') return value;
        if (key === 'connect') return async () => wrap(await value.call(obj));
        if (key !== 'query') return value.bind(obj);
        return async (/** @type {any[]} */ ...args) => {
          if (!state.fired && pattern.test(String(args[0]))) {
            state.fired = true;
            await hook();
          }
          return value.apply(obj, args);
        };
      },
    });
  return { pool: wrap(real), state };
}

describe(
  'publishing against other writers (PostgreSQL)',
  { skip: !pool },
  () => {
    const BEFORE = new Date(DEADLINE.getTime() - 1);
    const db = /** @type {import('pg').Pool} */ (pool);
    let clock = BEFORE;
    const now = () => clock;

    /** @param {import('express').Express} app @param {string} student */
    const submit = async (app, student, key = 'k') =>
      request(app)
        .post('/labs/lab-a/submissions')
        .set('Authorization', `Bearer ${await tokenFor(student, 'student')}`)
        .set('Idempotency-Key', key)
        .send({ language: 'cpp', source: 'int main() {}' });
    /** @param {import('express').Express} app */
    const publish = async (app) =>
      request(app)
        .post('/labs/lab-a/publish')
        .set('Authorization', `Bearer ${await tokenFor('ta-a', 'ta')}`)
        .set('Idempotency-Key', 'p');
    /** @param {string} id @param {string} student */
    const read = async (id, student) =>
      (
        await request(createApp({ jwtSecret: SECRET, now, pool: db }))
          .get(`/submissions/${id}`)
          .set('Authorization', `Bearer ${await tokenFor(student, 'student')}`)
      ).body;

    // Whichever of its two reads publish does first, the worker lands before the second.
    for (const [what, pattern] of /** @type {const} */ ([
      ['the verdicts', /FROM verdicts v/],
      ['the unjudged count', /NOT IN \('judged', 'failed'\)/],
    ])) {
      test(`a verdict saved just before publish reads ${what} is not skipped`, async () => {
        await seed(db);
        clock = BEFORE;
        const sent = await submit(
          createApp({ jwtSecret: SECRET, now, pool: db }),
          's-1',
        );
        assert.equal(sent.status, 202);
        clock = DEADLINE;
        const { worker } = createWorkerContainer({
          pool: db,
          now,
          evaluator: async () => ({
            accepted: true,
            verdicts: [
              {
                constraintId: 'c1',
                verdict: 'violation',
                evidence: [{ line: 1, text: 'int main() {}' }],
              },
            ],
          }),
        });
        const racing = interleave(db, pattern, () => worker.runOnce());
        const res = await publish(
          createApp({ jwtSecret: SECRET, now, pool: racing.pool }),
        );
        assert.equal(racing.state.fired, true);
        assert.equal(res.status, 409, JSON.stringify(res.body));
        assert.equal('result' in (await read(sent.body.id, 's-1')), false);
      });
    }

    test('a submission that passed the deadline check before publish is refused after it', async () => {
      await seed(db);
      clock = BEFORE;
      const plain = createApp({ jwtSecret: SECRET, now, pool: db });
      /** @type {import('supertest').Response | undefined} */
      let published;
      const racing = interleave(db, /^BEGIN/, async () => {
        clock = DEADLINE;
        published = await publish(plain);
      });
      const res = await submit(
        createApp({ jwtSecret: SECRET, now, pool: racing.pool }),
        's-1',
      );
      assert.equal(published?.status, 200);
      assert.equal(res.status, 409, JSON.stringify(res.body));
      assert.equal(res.body.type, 'https://leettkob.dev/problems/lab-closed');
      const { rows } = await db.query('SELECT 1 FROM submissions');
      assert.equal(rows.length, 0);
    });

    test('a lab published before its deadline (PA4 data) takes no work and marks none it did not cover', async () => {
      await seed(db);
      clock = BEFORE;
      const app = createApp({ jwtSecret: SECRET, now, pool: db });
      const old = (await submit(app, 's-1')).body.id;
      const late = (await submit(app, 's-2')).body.id;
      await db.query(
        `UPDATE submissions SET status = 'judged', accepted = true,
         created_at = CASE WHEN id = $1 THEN $2::timestamptz ELSE $3::timestamptz END`,
        [old, '2026-11-01T00:00:00Z', '2026-11-03T00:00:00Z'],
      );
      await db.query(
        `INSERT INTO lab_publications (lab_id, idempotency_key, published_at, deductions)
       VALUES ('lab-a', 'pa4', '2026-11-02T00:00:00Z', '{}')`,
      );
      assert.equal((await submit(app, 's-1', 'new')).status, 409);
      assert.equal(
        (await submit(app, 's-1')).status,
        202,
        'a replay still works',
      );
      assert.equal((await read(old, 's-1')).result.mark, 10);
      assert.equal('result' in (await read(late, 's-2')), false);
    });
  },
);
