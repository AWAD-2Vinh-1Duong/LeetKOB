// PostgreSQL tests for the observability store and the judge job trace columns.
import { describe, test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { SignJWT } from 'jose';
import { createApp } from '../../src/app.js';
import { createWorkerContainer } from '../../src/container.js';
import { createPool } from '../../src/shared/db.js';
import { PostgresObservabilityRepository } from '../../src/modules/observability/repository/observability.repository.postgres.js';
import { PostgresJudgeJobsRepository } from '../../src/modules/grading/repository/judge-jobs.repository.postgres.js';

const hasDb = Boolean(process.env.DATABASE_URL);
const TRACE_ID = '4bf92f3577b34da6a3ce929d0e0e4736';
const PARENT_SPAN = '00f067aa0ba902b7';

describe('observability repository (PostgreSQL)', { skip: !hasDb }, () => {
  /** @type {import('pg').Pool} */
  let pool;
  /** @type {PostgresObservabilityRepository} */
  let repo;
  /** @type {PostgresJudgeJobsRepository} */
  let jobs;

  before(() => {
    if (!hasDb) return;
    pool = createPool(process.env.DATABASE_URL);
    repo = new PostgresObservabilityRepository({ pool });
    jobs = new PostgresJudgeJobsRepository({ pool });
  });

  after(async () => {
    if (pool) await pool.end();
  });

  beforeEach(async () => {
    if (!hasDb) return;
    await pool.query(
      `TRUNCATE TABLE obs_alerts, obs_spans, obs_logs, llm_call_logs, verdicts,
         judge_jobs, submissions, class_enrollments, class_staff, labs,
         classes, users CASCADE;`,
    );
    await pool.query(
      `INSERT INTO users (id, email, password_hash, role) VALUES
       ('s1', 's1@student.hcmus.edu.vn', 'hash', 'student'),
       ('obs-1', 'observer@leettkob.dev', 'hash', 'observer');`,
    );
    await pool.query(`INSERT INTO classes (id, name) VALUES ('c1', 'CS101');`);
    await pool.query(
      `INSERT INTO class_enrollments (class_id, student_id) VALUES ('c1', 's1');`,
    );
    await pool.query(
      `INSERT INTO labs (id, class_id, title, statement, tests, constraints, deadline)
       VALUES ('lab-1', 'c1', 'Lab', 'Statement', '[]'::jsonb, '[]'::jsonb, '2030-01-01T00:00:00Z');`,
    );
    await pool.query(
      `INSERT INTO submissions (id, lab_id, student_id, language, source, status, idempotency_key, fingerprint)
       VALUES ('sub-1', 'lab-1', 's1', 'cpp', 'int main(){}', 'queued', 'k1', repeat('a', 64));`,
    );
  });

  test('insert / find logs by each id, level and limit, plus request stats', async () => {
    await repo.insertLog({
      time: '2026-12-22T10:00:00.000Z',
      level: 'info',
      service: 'api',
      event: 'http.request',
      message: 'POST /labs/lab-1/submissions 202',
      submissionId: 'sub-1',
      requestId: 'req-1',
      traceId: TRACE_ID,
      fields: { status: 202, durationMs: 12 },
    });
    await repo.insertLog({
      time: '2026-12-22T10:00:01.000Z',
      level: 'warn',
      service: 'api',
      event: 'http.request',
      message: 'GET /missing 404',
      submissionId: 'sub-1',
      requestId: 'req-2',
      traceId: TRACE_ID,
      fields: { status: 404 },
    });
    await repo.insertLog({
      time: '2026-12-22T10:00:02.000Z',
      level: 'error',
      service: 'worker',
      event: 'judge.error',
      message: 'Judge job failed',
      submissionId: 'sub-1',
      requestId: 'req-2',
      traceId: TRACE_ID,
      fields: { error: 'boom' },
    });
    await repo.insertLog({
      time: '2026-12-22T10:00:03.000Z',
      level: 'error',
      service: 'api',
      event: 'http.request',
      message: 'POST /boom 500',
      submissionId: 'sub-2',
      requestId: 'req-3',
      traceId: TRACE_ID,
      fields: { status: 500 },
    });

    const bySubmission = await repo.findLogs({ submissionId: 'sub-1' });
    assert.equal(bySubmission.length, 3);
    assert.ok(bySubmission[0].time >= bySubmission[1].time);
    assert.equal(bySubmission[0].fields.error, 'boom');

    assert.equal((await repo.findLogs({ requestId: 'req-2' })).length, 2);
    assert.equal((await repo.findLogs({ traceId: TRACE_ID })).length, 4);
    assert.equal((await repo.findLogs({ level: 'error' })).length, 2);
    assert.equal((await repo.findLogs({ limit: 1 })).length, 1);

    const stats = await repo.requestStats(new Date('2026-12-22T09:59:00.000Z'));
    assert.deepEqual(stats, { total: 3, clientErrors: 1, serverErrors: 1 });
  });

  test('spans, percentiles source data, verdict summary, model stats and spend', async () => {
    const base =
      /** @type {Pick<import('../../src/modules/observability/repository/observability.repository.js').ObsSpan, 'traceId' | 'requestId' | 'service' | 'submissionId' | 'parentSpanId' | 'status'>} */ ({
        traceId: TRACE_ID,
        requestId: 'req-1',
        service: 'worker',
        submissionId: 'sub-1',
        parentSpanId: null,
        status: 'ok',
      });
    await repo.insertSpan({
      ...base,
      id: '1111111111111111',
      name: 'judge.total',
      startedAt: '2026-12-22T10:00:00.000Z',
      endedAt: '2026-12-22T10:00:03.500Z',
      durationMs: 3500,
      attributes: { jobId: 'j1' },
    });
    await repo.insertSpan({
      ...base,
      id: '2222222222222222',
      name: 'judge.total',
      startedAt: '2026-12-22T10:01:00.000Z',
      endedAt: '2026-12-22T10:01:01.500Z',
      durationMs: 1500,
      status: 'error',
      attributes: { jobId: 'j2' },
    });
    await repo.insertSpan({
      ...base,
      id: '3333333333333333',
      name: 'judge.save',
      startedAt: '2026-12-22T10:00:03.400Z',
      endedAt: '2026-12-22T10:00:03.500Z',
      durationMs: 100,
      attributes: { verdicts: 4, unsure: 1, passed: 2, violations: 1 },
    });
    const modelBase = {
      ...base,
      name: 'model.call',
      parentSpanId: '1111111111111111',
      attributes: {
        model: 'ocg/deepseek-v4.1-flash',
        outcome: 'ok',
        inputTokens: 100,
        outputTokens: 20,
        costUsd: 0.00002,
        labId: 'lab-1',
      },
      endedAt: '2026-12-22T10:00:03.000Z',
      durationMs: 3000,
    };
    await repo.insertSpan({
      ...modelBase,
      id: '4444444444444444',
      startedAt: '2026-12-22T10:00:00.000Z',
    });
    await repo.insertSpan({
      ...modelBase,
      id: '5555555555555555',
      startedAt: '2026-12-22T10:00:04.000Z',
      endedAt: '2026-12-22T10:00:09.000Z',
      durationMs: 5000,
      attributes: {
        model: 'ocg/deepseek-v4.1-flash',
        outcome: 'timeout',
        costUsd: 0,
        labId: 'lab-1',
      },
    });
    await repo.insertSpan({
      ...modelBase,
      id: '6666666666666666',
      startedAt: '2026-12-22T10:00:10.000Z',
      endedAt: '2026-12-22T10:00:10.100Z',
      durationMs: 100,
      attributes: {
        model: 'ocg/deepseek-v4.1-flash',
        outcome: 'model-error',
        costUsd: 0.00001,
        labId: 'lab-2',
      },
    });

    const spans = await repo.findSpansBySubmission('sub-1');
    assert.equal(spans.length, 6);
    assert.ok(spans[0].startedAt <= spans[spans.length - 1].startedAt);

    const since = new Date('2026-12-22T09:00:00.000Z');
    const durations = await repo.judgeDurations(since);
    assert.deepEqual(durations, [
      { durationMs: 3500, status: 'ok' },
      { durationMs: 1500, status: 'error' },
    ]);
    assert.deepEqual(await repo.verdictSummary(since), {
      total: 4,
      unsure: 1,
      passed: 2,
      violations: 1,
    });
    const model = await repo.modelCallStats(since);
    assert.equal(model.count, 3);
    assert.equal(model.errors, 1);
    assert.equal(model.timeouts, 1);
    assert.deepEqual(model.durations, [3000, 5000, 100]);
    const spend = await repo.spendStats();
    assert.equal(spend.totalUsd, 0.00003);
    assert.equal(spend.maxLabUsd, 0.00002);
  });

  test('model failures persist a separate alert and leave judge history empty', async () => {
    const now = new Date('2027-01-02T15:00:00Z');
    const app = createApp({
      pool,
      jwtSecret: 'x'.repeat(32),
      now: () => now,
      modelWindowMinutes: 1,
      modelFailureThreshold: 0.6,
    });
    const service =
      /** @type {import('../../src/modules/observability/service/observability.service.js').ObservabilityService} */ (
        app.locals.observability
      );
    for (const outcome of ['ok', 'timeout', 'schema', 'model-error']) {
      await service.recordSpan({
        name: 'model.call',
        service: 'worker',
        traceId: TRACE_ID,
        startedAt: now.toISOString(),
        endedAt: now.toISOString(),
        durationMs: 0,
        attributes: { outcome },
      });
    }
    const firing = await service.checkModelAlert();
    assert.equal(firing?.value, 0.75);
    const observer = await new SignJWT({ sub: 'observer-1', role: 'observer' })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime(Math.floor(now.getTime() / 1000) + 3600)
      .sign(new TextEncoder().encode('x'.repeat(32)));
    const { body } = await request(app)
      .get('/observability/overview')
      .set('Authorization', 'Bearer ' + observer)
      .expect(200);
    assert.equal(body.modelAlert.threshold, 0.6);
    assert.equal(body.modelAlert.windowMinutes, 1);
    assert.deepEqual(body.modelAlert.history, [firing]);
    assert.deepEqual(body.alert.history, []);
  });

  test('alerts insert, latest per rule and recent history', async () => {
    const first = await repo.insertAlert({
      rule: 'judge-slo-breach',
      firedAt: '2026-12-22T10:00:00.000Z',
      value: 61,
      threshold: 60,
      message: 'first',
    });
    const second = await repo.insertAlert({
      rule: 'judge-slo-breach',
      firedAt: '2026-12-22T10:02:00.000Z',
      value: 70,
      threshold: 60,
      message: 'second',
    });
    assert.equal(typeof first.id, 'string');
    assert.equal(
      (await repo.lastAlertByRule('judge-slo-breach'))?.id,
      second.id,
    );
    assert.equal(await repo.lastAlertByRule('other-rule'), null);
    const recent = await repo.recentAlerts(5);
    assert.equal(recent.length, 2);
    assert.equal(recent[0].message, 'second');
    assert.equal(recent[0].firedAt, '2026-12-22T10:02:00.000Z');
  });

  test('one trace runs from the HTTP request through the stored queue to the saved verdict', async () => {
    const secret = 'test-secret-not-a-real-one-0123456789';
    const auth = await new SignJWT({ sub: 's1', role: 'student' })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(secret));
    await pool.query('DELETE FROM submissions');
    const res = await request(createApp({ jwtSecret: secret, pool }))
      .post('/labs/lab-1/submissions')
      .set('Authorization', `Bearer ${auth}`)
      .set('Idempotency-Key', 'trace-1')
      .set('traceparent', `00-${TRACE_ID}-${PARENT_SPAN}-01`)
      .send({ language: 'cpp', source: 'int main() {}' });
    assert.equal(res.status, 202, JSON.stringify(res.body));
    const { worker } = createWorkerContainer({
      pool,
      evaluator: async () => ({ verdicts: [] }),
    });
    assert.equal((await worker.runOnce())?.outcome, 'completed');

    const { rows } = await pool.query(
      `SELECT DISTINCT name, trace_id FROM obs_spans WHERE submission_id = $1`,
      [res.body.id],
    );
    const names = rows.map((r) => r.name);
    for (const name of [
      'queue.enqueue',
      'queue.claim',
      'judge.total',
      'judge.save',
    ])
      assert.ok(names.includes(name), `${name} in ${names}`);
    assert.deepEqual([...new Set(rows.map((r) => r.trace_id))], [TRACE_ID]);
  });

  test('judge_jobs keeps requestId and traceparent through enqueue, claim and queueStats', async () => {
    const createdAt = new Date('2026-12-22T10:00:00.000Z');
    const { job, created } = await jobs.enqueue('sub-1', createdAt, {
      requestId: 'req-pg-1',
      traceparent: `00-${TRACE_ID}-${PARENT_SPAN}-01`,
    });
    assert.equal(created, true);
    assert.equal(job.requestId, 'req-pg-1');
    assert.equal(job.traceparent, `00-${TRACE_ID}-${PARENT_SPAN}-01`);

    const stored = await jobs.findJobsBySubmission('sub-1');
    assert.equal(stored[0].requestId, 'req-pg-1');
    assert.equal(stored[0].traceparent, `00-${TRACE_ID}-${PARENT_SPAN}-01`);

    const queue = await jobs.queueStats(new Date(createdAt.getTime() + 90_000));
    assert.equal(queue.depth, 1);
    assert.ok(Math.abs(queue.oldestAgeSeconds - 90) < 1);

    const claimed = await jobs.claimNext(
      'worker-1',
      new Date(createdAt.getTime() + 95_000),
    );
    assert.equal(claimed?.requestId, 'req-pg-1');
    assert.equal(claimed?.traceparent, `00-${TRACE_ID}-${PARENT_SPAN}-01`);
    const drained = await jobs.queueStats(
      new Date(createdAt.getTime() + 95_000),
    );
    assert.equal(drained.depth, 0);
    assert.equal(drained.oldestAgeSeconds, 0);
  });
});
