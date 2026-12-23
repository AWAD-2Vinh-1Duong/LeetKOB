// Contract and guardrail tests for docs/contract/observability.md (T10-T12, in-app stack).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { SignJWT } from 'jose';
import { createApp } from '../../src/app.js';
import { createWorkerContainer } from '../../src/container.js';
import { InMemoryLabRepository } from '../../src/modules/labs/repository/labs.repository.memory.js';
import { InMemorySubmissionRepository } from '../../src/modules/submissions/repository/submissions.repository.memory.js';
import { InMemoryJudgeJobsRepository } from '../../src/modules/grading/repository/judge-jobs.repository.memory.js';
import { InMemoryObservabilityRepository } from '../../src/modules/observability/repository/observability.repository.memory.js';
import { ObservabilityService } from '../../src/modules/observability/service/observability.service.js';

const SECRET = 'test-secret-not-a-real-one-0123456789';
const PROBLEM_BASE = 'https://leettkob.dev/problems/';
const NOW = new Date('2026-12-22T10:00:00.000Z');
const FUTURE = new Date('2030-01-01T00:00:00.000Z');
const SOURCE = [
  '#include <iostream>',
  '// SOURCE_SECRET_MARKER_9f3',
  'int main() { return 0; }',
  '',
].join('\n');
const PROMPT_SECRET = 'PROMPT_SECRET_TEXT';
const RESPONSE_SECRET = 'RESPONSE_SECRET_TEXT';
const STUDENT_EMAIL = 's1@student.hcmus.edu.vn';

/** @param {string} sub @param {'admin'|'ta'|'student'|'observer'} role @param {Date} now */
const token = (sub, role, now) =>
  new SignJWT({ sub, role })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime(Math.floor(now.getTime() / 1000) + 3600)
    .sign(new TextEncoder().encode(SECRET));

/**
 * @param {import('supertest').Response} res
 * @param {number} status
 * @param {string} slug
 */
function assertProblem(res, status, slug) {
  assert.equal(res.status, status);
  assert.match(res.headers['content-type'], /^application\/problem\+json/);
  assert.equal(res.body.type, PROBLEM_BASE + slug);
  assert.equal(res.body.status, status);
  assert.equal(typeof res.body.title, 'string');
  assert.equal(typeof res.body.detail, 'string');
  assert.equal(typeof res.body.instance, 'string');
}

/**
 * @param {{ sloThresholdSeconds?: number }} [opts]
 */
function buildFixture({ sloThresholdSeconds = 60 } = {}) {
  const nowRef = { value: new Date(NOW) };
  const now = () => nowRef.value;
  const labRepository = new InMemoryLabRepository({
    labs: [
      {
        id: 'lab-obs',
        classId: 'c1',
        deadline: FUTURE,
        title: 'Merge sort',
        statement: 'Implement merge sort.',
        tests: [{ input: '2\n2 1\n', expectedOutput: '1 2\n' }],
        constraints: [
          { id: 'c1', text: 'Do not use `std::sort`', deduction: 50 },
          { id: 'c2', text: 'Must run in O(n log n) time', deduction: 50 },
        ],
      },
    ],
    enrollments: [{ classId: 'c1', studentId: 's1' }],
  });
  const submissionRepository = new InMemorySubmissionRepository();
  const judgeJobsRepository = new InMemoryJudgeJobsRepository({
    submissionRepository,
    labRepository,
    usersById: new Map([['s1', { id: 's1', email: STUDENT_EMAIL }]]),
  });
  const observabilityRepository = new InMemoryObservabilityRepository();
  const app = createApp({
    jwtSecret: SECRET,
    now,
    labRepository,
    submissionRepository,
    judgeJobsRepository,
    observabilityRepository,
    sloThresholdSeconds,
    costCapPerLabUsd: 1,
  });
  /** @type {import('../../src/modules/grading/service/judge-worker.service.js').SandboxRunner} */
  const sandboxRunner = async () => {
    nowRef.value = new Date(nowRef.value.getTime() + 200);
    return {
      outcome: 'ok',
      stdout: '1 2\n',
      stderr: '',
      exitCode: 0,
      durationMs: 200,
    };
  };
  /** @type {import('../../src/modules/grading/service/judge-worker.service.js').Judge} */
  const judge = {
    async judge({ constraints }) {
      nowRef.value = new Date(nowRef.value.getTime() + 3000);
      return {
        verdicts: constraints.map((c) => ({
          constraintId: c.id,
          verdict: 'pass',
          evidence: [],
          decidedBy: 'model',
        })),
        call: {
          model: 'ocg/deepseek-v4.1-flash',
          prompt: `PROMPT ${PROMPT_SECRET}`,
          response: RESPONSE_SECRET,
          outcome: 'ok',
          latencyMs: 3000,
          requestId: 'provider-req-1',
          inputTokens: 100,
          outputTokens: 20,
          costUsd: 0.00002,
        },
      };
    },
  };
  const workerContainer = createWorkerContainer({
    judgeJobsRepository,
    judge,
    sandboxRunner,
    observabilityRepository,
    workerId: 'worker-obs-test',
    now,
  });
  return {
    app,
    nowRef,
    now,
    labRepository,
    submissionRepository,
    judgeJobsRepository,
    observabilityRepository,
    worker: workerContainer.worker,
    observability: /** @type {ObservabilityService} */ (
      app.locals.observability
    ),
  };
}

/** @param {() => boolean} cond @param {number} [timeoutMs] */
async function waitUntil(cond, timeoutMs = 1000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (cond()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error('Timed out waiting for condition');
}

describe('observability API contract', () => {
  test('submission flow produces correlated logs and a trace across API, queue and judge', async () => {
    const fx = buildFixture();
    const student = await token('s1', 'student', fx.now());
    const observer = await token('observer-1', 'observer', fx.now());

    const res = await request(fx.app)
      .post('/labs/lab-obs/submissions')
      .set('Authorization', `Bearer ${student}`)
      .set('Idempotency-Key', 'obs-flow-1')
      .set('x-request-id', 'req-obs-1')
      .send({ language: 'cpp', source: SOURCE });
    assert.equal(res.status, 202);
    const submissionId = res.body.id;

    const jobs =
      await fx.judgeJobsRepository.findJobsBySubmission(submissionId);
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].requestId, 'req-obs-1');
    assert.match(
      jobs[0].traceparent ?? '',
      /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/,
    );
    const traceId = (jobs[0].traceparent ?? '').split('-')[1];
    const apiSpanId = (jobs[0].traceparent ?? '').split('-')[2];

    fx.nowRef.value = new Date(fx.now().getTime() + 500);
    const processed = await fx.worker.runOnce();
    assert.equal(processed?.outcome, 'completed');

    const logsRes = await request(fx.app)
      .get('/observability/logs')
      .query({ submissionId })
      .set('Authorization', `Bearer ${observer}`);
    assert.equal(logsRes.status, 200);
    const logs = logsRes.body.items;
    const events = new Set(logs.map((/** @type {any} */ l) => l.event));
    for (const event of [
      'http.request',
      'submission.queued',
      'worker.job.started',
      'sandbox.test',
      'judge.sandbox',
      'judge.hard-rules',
      'model.call',
      'verdicts.saved',
    ]) {
      assert.ok(events.has(event), `missing log event ${event}`);
    }
    for (const item of logs) {
      assert.equal(typeof item.time, 'string');
      assert.ok(['debug', 'info', 'warn', 'error'].includes(item.level));
      assert.ok(['api', 'worker'].includes(item.service));
      assert.equal(item.submissionId, submissionId);
      assert.equal(item.requestId, 'req-obs-1');
      assert.equal(item.traceId, traceId);
      assert.equal(typeof item.message, 'string');
      assert.equal(typeof item.fields, 'object');
    }
    const httpLog = logs.find(
      (/** @type {any} */ l) => l.event === 'http.request',
    );
    assert.equal(httpLog.fields.status, 202);
    assert.equal(httpLog.fields.method, 'POST');

    // Guardrail: no source code, prompt, response, email or secret in logs or trace.
    const serializedLogs = JSON.stringify(logsRes.body);
    for (const forbidden of [
      'SOURCE_SECRET_MARKER_9f3',
      PROMPT_SECRET,
      RESPONSE_SECRET,
      STUDENT_EMAIL,
    ]) {
      assert.ok(!serializedLogs.includes(forbidden), `log leaked ${forbidden}`);
    }

    const traceRes = await request(fx.app)
      .get(`/observability/submissions/${submissionId}/trace`)
      .set('Authorization', `Bearer ${observer}`);
    assert.equal(traceRes.status, 200);
    assert.equal(traceRes.body.traceId, traceId);
    assert.equal(traceRes.body.submissionId, submissionId);
    assert.ok(traceRes.body.durationMs >= 3500);
    const spans = traceRes.body.spans;
    /** @param {string} name */
    const span = (name) =>
      spans.find((/** @type {any} */ s) => s.name === name);
    for (const name of [
      'http.request',
      'queue.enqueue',
      'queue.claim',
      'judge.total',
      'judge.sandbox',
      'judge.hard-rules',
      'model.call',
      'judge.save',
    ]) {
      assert.ok(span(name), `missing span ${name}`);
      assert.ok(span(name).durationMs >= 0);
      assert.ok(span(name).startedAt <= span(name).endedAt);
    }
    const httpSpan = span('http.request');
    assert.equal(httpSpan.id, apiSpanId);
    assert.equal(httpSpan.parentSpanId, null);
    assert.equal(span('queue.enqueue').parentSpanId, httpSpan.id);
    assert.equal(span('queue.enqueue').service, 'api');
    assert.equal(span('judge.total').parentSpanId, httpSpan.id);
    assert.equal(span('judge.total').service, 'worker');
    assert.equal(
      span('judge.total').startedAt,
      new Date(jobs[0].createdAt).toISOString(),
    );
    for (const name of [
      'queue.claim',
      'judge.sandbox',
      'judge.hard-rules',
      'model.call',
      'judge.save',
    ]) {
      assert.equal(span(name).parentSpanId, span('judge.total').id);
    }
    assert.equal(span('judge.sandbox').attributes.accepted, true);
    assert.equal(span('judge.hard-rules').attributes.hardDecided, 1);
    assert.equal(
      span('model.call').attributes.model,
      'ocg/deepseek-v4.1-flash',
    );
    assert.equal(span('model.call').attributes.inputTokens, 100);
    assert.equal(span('model.call').attributes.outputTokens, 20);
    assert.equal(span('model.call').attributes.costUsd, 0.00002);
    assert.equal(span('model.call').attributes.outcome, 'ok');
    assert.equal(span('model.call').attributes.labId, 'lab-obs');
    assert.equal(span('judge.save').attributes.verdicts, 2);
    assert.equal(span('judge.save').attributes.unsure, 0);

    const serializedTrace = JSON.stringify(traceRes.body);
    for (const forbidden of [
      'SOURCE_SECRET_MARKER_9f3',
      PROMPT_SECRET,
      RESPONSE_SECRET,
      STUDENT_EMAIL,
    ]) {
      assert.ok(
        !serializedTrace.includes(forbidden),
        `trace leaked ${forbidden}`,
      );
    }

    const overviewRes = await request(fx.app)
      .get('/observability/overview')
      .set('Authorization', `Bearer ${observer}`);
    assert.equal(overviewRes.status, 200);
    const overview = overviewRes.body;
    assert.equal(overview.windows.requestsMinutes, 15);
    assert.equal(overview.windows.historyHours, 24);
    assert.ok(overview.requests.total >= 1);
    assert.equal(overview.requests.clientErrors, 0);
    assert.equal(overview.requests.serverErrors, 0);
    assert.equal(overview.queue.depth, 0);
    assert.equal(overview.queue.oldestAgeSeconds, 0);
    assert.equal(overview.judge.count, 1);
    assert.equal(overview.judge.p50Seconds, 3.7);
    assert.equal(overview.judge.p95Seconds, 3.7);
    assert.equal(overview.model.count, 1);
    assert.equal(overview.model.errors, 0);
    assert.equal(overview.model.timeouts, 0);
    assert.equal(overview.model.p50Seconds, 3);
    assert.equal(overview.unsure.total, 2);
    assert.equal(overview.unsure.unsure, 0);
    assert.equal(overview.unsure.share, 0);
    assert.equal(overview.spend.totalUsd, 0.00002);
    assert.equal(overview.spend.maxLabUsd, 0.00002);
    assert.equal(overview.spend.capPerLabUsd, 1);
    assert.equal(overview.spend.overCap, false);
    assert.equal(overview.slo.thresholdSeconds, 60);
    assert.equal(overview.slo.samples, 1);
    assert.equal(overview.slo.withinThreshold, 1);
    assert.equal(overview.slo.attainment, 1);
    assert.equal(overview.slo.met, true);
    assert.equal(overview.alert.rule, 'judge-slo-breach');
    assert.equal(overview.alert.breached, false);
    assert.equal(overview.alert.lastFiredAt, null);
    assert.deepEqual(overview.alert.history, []);

    // Logs can be filtered by each id, level and limit.
    for (const query of [
      { submissionId },
      { requestId: 'req-obs-1' },
      { traceId },
    ]) {
      const filtered = await request(fx.app)
        .get('/observability/logs')
        .query(query)
        .set('Authorization', `Bearer ${observer}`);
      assert.equal(filtered.status, 200);
      assert.equal(filtered.body.items.length, logs.length);
    }
    const limited = await request(fx.app)
      .get('/observability/logs')
      .query({ submissionId, limit: 2 })
      .set('Authorization', `Bearer ${observer}`);
    assert.equal(limited.body.items.length, 2);
    const infos = await request(fx.app)
      .get('/observability/logs')
      .query({ submissionId, level: 'info' })
      .set('Authorization', `Bearer ${observer}`);
    assert.ok(
      infos.body.items.every(
        (/** @type {any} */ item) => item.level === 'info',
      ),
    );

    const missingTrace = await request(fx.app)
      .get('/observability/submissions/does-not-exist/trace')
      .set('Authorization', `Bearer ${observer}`);
    assert.equal(missingTrace.status, 200);
    assert.equal(missingTrace.body.traceId, null);
    assert.deepEqual(missingTrace.body.spans, []);
    assert.equal(missingTrace.body.durationMs, 0);
  });

  test('only observers and admins may read; students, TAs and anonymous callers are refused', async () => {
    const fx = buildFixture();
    const observer = await token('observer-1', 'observer', fx.now());
    const admin = await token('admin-1', 'admin', fx.now());
    const student = await token('s1', 'student', fx.now());
    const ta = await token('ta-1', 'ta', fx.now());

    assertProblem(
      await request(fx.app).get('/observability/overview'),
      401,
      'unauthenticated',
    );
    assertProblem(
      await request(fx.app)
        .get('/observability/logs')
        .set('Authorization', `Bearer ${student}`),
      403,
      'observer-only',
    );
    assertProblem(
      await request(fx.app)
        .get('/observability/overview')
        .set('Authorization', `Bearer ${ta}`),
      403,
      'observer-only',
    );
    assert.equal(
      (
        await request(fx.app)
          .get('/observability/overview')
          .set('Authorization', `Bearer ${admin}`)
      ).status,
      200,
    );
    assert.equal(
      (
        await request(fx.app)
          .get('/observability/overview')
          .set('Authorization', `Bearer ${observer}`)
      ).status,
      200,
    );

    // The observer role is read-only: it cannot submit or create a lab.
    assertProblem(
      await request(fx.app)
        .post('/labs/lab-obs/submissions')
        .set('Authorization', `Bearer ${observer}`)
        .set('Idempotency-Key', 'observer-try')
        .send({ language: 'cpp', source: SOURCE }),
      403,
      'forbidden-role',
    );
    assertProblem(
      await request(fx.app)
        .post('/labs')
        .set('Authorization', `Bearer ${observer}`)
        .send({}),
      403,
      'staff-only',
    );
  });

  test('a caller x-request-id longer than 255 chars is clamped instead of breaking enqueue', async () => {
    const fx = buildFixture();
    const student = await token('s1', 'student', fx.now());
    const observer = await token('observer-1', 'observer', fx.now());
    const longId = 'r'.repeat(300);
    const res = await request(fx.app)
      .post('/labs/lab-obs/submissions')
      .set('Authorization', `Bearer ${student}`)
      .set('Idempotency-Key', 'long-req-id-1')
      .set('x-request-id', longId)
      .send({ language: 'cpp', source: SOURCE });
    assert.equal(res.status, 202);
    assert.equal(res.headers['x-request-id'].length, 255);
    const jobs = await fx.judgeJobsRepository.findJobsBySubmission(res.body.id);
    assert.equal(jobs[0].requestId?.length, 255);
    const logs = await request(fx.app)
      .get('/observability/logs')
      .query({ requestId: 'r'.repeat(255) })
      .set('Authorization', `Bearer ${observer}`);
    assert.equal(logs.status, 200);
    assert.ok(logs.body.items.length >= 1);
    assert.ok(
      logs.body.items.every(
        (/** @type {any} */ item) => item.requestId === 'r'.repeat(255),
      ),
    );
  });

  test('invalid query values return 400 validation-error', async () => {
    const fx = buildFixture();
    const observer = await token('observer-1', 'observer', fx.now());
    assertProblem(
      await request(fx.app)
        .get('/observability/logs')
        .query({ limit: 999 })
        .set('Authorization', `Bearer ${observer}`),
      400,
      'validation-error',
    );
    assertProblem(
      await request(fx.app)
        .get('/observability/logs')
        .query({ traceId: 'not-hex' })
        .set('Authorization', `Bearer ${observer}`),
      400,
      'validation-error',
    );
  });
});

describe('SLO alert and log redaction', () => {
  test('alert fires once per cooldown, has a matching log row and appears in overview history', async () => {
    const fx = buildFixture();
    const observer = await token('observer-1', 'observer', fx.now());
    // A queued job 90 seconds old breaches the 60s SLO threshold.
    await fx.judgeJobsRepository.enqueue(
      'sub-old',
      new Date(fx.now().getTime() - 90_000),
    );
    const service = new ObservabilityService({
      repository: fx.observabilityRepository,
      judgeJobsRepository: fx.judgeJobsRepository,
      now: fx.now,
      sloThresholdSeconds: 60,
      alertCooldownMs: 60_000,
    });

    const first = await service.checkSloAlert();
    assert.ok(first);
    assert.equal(first.rule, 'judge-slo-breach');
    assert.equal(first.threshold, 60);
    assert.ok(first.value >= 90);
    assert.match(first.message, /SLO alert/);

    const alertLogs = fx.observabilityRepository.logs.filter(
      (log) => log.event === 'alert.fired',
    );
    assert.equal(alertLogs.length, 1);
    assert.equal(alertLogs[0].level, 'error');
    assert.equal(alertLogs[0].time, first.firedAt);
    assert.equal(alertLogs[0].fields.rule, 'judge-slo-breach');
    assert.equal(alertLogs[0].fields.threshold, 60);
    assert.equal(alertLogs[0].fields.value, first.value);

    // Same instant: cooldown stops a duplicate alert.
    assert.equal(await service.checkSloAlert(), null);

    // After the 60s cooldown, the still-breached queue fires a second alert.
    fx.nowRef.value = new Date(fx.now().getTime() + 61_000);
    const second = await service.checkSloAlert();
    assert.ok(second);
    assert.notEqual(second.firedAt, first.firedAt);

    const overviewRes = await request(fx.app)
      .get('/observability/overview')
      .set('Authorization', `Bearer ${observer}`);
    assert.equal(overviewRes.status, 200);
    assert.equal(overviewRes.body.alert.history.length, 2);
    assert.equal(overviewRes.body.alert.history[0].firedAt, second.firedAt);
    assert.equal(overviewRes.body.alert.lastFiredAt, second.firedAt);
    assert.equal(overviewRes.body.alert.breached, true);
    assert.equal(overviewRes.body.queue.depth, 1);
    assert.ok(overviewRes.body.queue.oldestAgeSeconds >= 150);

    const logsRes = await request(fx.app)
      .get('/observability/logs')
      .query({ level: 'error' })
      .set('Authorization', `Bearer ${observer}`);
    assert.equal(logsRes.status, 200);
    assert.equal(logsRes.body.items.length, 2);
    assert.ok(
      logsRes.body.items.every(
        (/** @type {any} */ item) => item.event === 'alert.fired',
      ),
    );
  });

  test('the alert monitor fires for an aged queued job with no job completions (dead worker)', async () => {
    const fx = buildFixture();
    await fx.judgeJobsRepository.enqueue(
      'sub-old',
      new Date(fx.now().getTime() - 90_000),
    );
    const stop = fx.observability.startAlertMonitor(5);
    try {
      await waitUntil(() => fx.observabilityRepository.alerts.length >= 1);
    } finally {
      stop();
    }
    const alerts = await fx.observabilityRepository.recentAlerts(5);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].rule, 'judge-slo-breach');
    assert.ok(alerts[0].value >= 90);
    const alertLogs = fx.observabilityRepository.logs.filter(
      (log) => log.event === 'alert.fired',
    );
    assert.equal(alertLogs.length, 1);
    assert.equal(alertLogs[0].time, alerts[0].firedAt);
    assert.equal(alertLogs[0].service, 'api');

    // The timer stopped with the returned function: no alert after the cooldown.
    fx.nowRef.value = new Date(fx.now().getTime() + 61_000);
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(fx.observabilityRepository.alerts.length, 1);
  });

  test('the alert monitor fires from judge p95 alone when the queue is empty', async () => {
    const fx = buildFixture({ sloThresholdSeconds: 3 });
    const student = await token('s1', 'student', fx.now());
    const observer = await token('observer-1', 'observer', fx.now());
    const res = await request(fx.app)
      .post('/labs/lab-obs/submissions')
      .set('Authorization', `Bearer ${student}`)
      .set('Idempotency-Key', 'p95-alert-1')
      .send({ language: 'cpp', source: SOURCE });
    assert.equal(res.status, 202);
    fx.nowRef.value = new Date(fx.now().getTime() + 500);
    assert.equal((await fx.worker.runOnce())?.outcome, 'completed');

    // No job completion triggers the alert: the API monitor checks on its own timer.
    const stop = fx.observability.startAlertMonitor(5);
    try {
      await waitUntil(() => fx.observabilityRepository.alerts.length >= 1);
    } finally {
      stop();
    }

    const overviewRes = await request(fx.app)
      .get('/observability/overview')
      .set('Authorization', `Bearer ${observer}`);
    assert.equal(overviewRes.status, 200);
    const overview = overviewRes.body;
    assert.equal(overview.queue.depth, 0);
    assert.equal(overview.queue.oldestAgeSeconds, 0);
    assert.equal(overview.alert.breached, true);
    assert.equal(overview.alert.history.length, 1);
    assert.equal(overview.alert.history[0].threshold, 3);
    assert.equal(overview.alert.history[0].value, 3.7);
    assert.equal(overview.alert.lastFiredAt, overview.alert.history[0].firedAt);
    const alertLogs = fx.observabilityRepository.logs.filter(
      (log) => log.event === 'alert.fired',
    );
    assert.equal(alertLogs.length, 1);
    assert.equal(alertLogs[0].time, overview.alert.history[0].firedAt);
    assert.equal(alertLogs[0].fields.p95Seconds, 3.7);
  });

  test('a failed judge span counts as not meeting the SLO and is left out of judge percentiles', async () => {
    const fx = buildFixture();
    await fx.observability.recordSpan({
      id: 'ok-span',
      traceId: 'c'.repeat(32),
      name: 'judge.total',
      service: 'worker',
      submissionId: 'sub-ok',
      startedAt: '2026-12-22T09:59:00.000Z',
      endedAt: '2026-12-22T09:59:03.700Z',
      durationMs: 3700,
      status: 'ok',
      attributes: {},
    });
    await fx.observability.recordSpan({
      id: 'err-span',
      traceId: 'd'.repeat(32),
      name: 'judge.total',
      service: 'worker',
      submissionId: 'sub-err',
      startedAt: '2026-12-22T09:59:00.000Z',
      endedAt: '2026-12-22T09:59:00.100Z',
      durationMs: 100,
      status: 'error',
      attributes: {},
    });
    const overview = await fx.observability.getOverview();
    assert.equal(overview.judge.count, 2);
    assert.equal(overview.judge.p50Seconds, 3.7);
    assert.equal(overview.judge.p95Seconds, 3.7);
    assert.equal(overview.slo.samples, 2);
    assert.equal(overview.slo.withinThreshold, 1);
    assert.equal(overview.slo.attainment, 0.5);
    assert.equal(overview.slo.met, false);
  });

  test('getTrace picks the latest trace when a submission has spans from two attempts', async () => {
    const repository = new InMemoryObservabilityRepository();
    const service = new ObservabilityService({ repository, now: () => NOW });
    await service.recordSpan({
      id: 'old-span',
      traceId: 'a'.repeat(32),
      name: 'http.request',
      service: 'api',
      submissionId: 'sub',
      startedAt: '2026-12-22T09:00:00.000Z',
      endedAt: '2026-12-22T09:00:00.100Z',
      durationMs: 100,
      attributes: {},
    });
    await service.recordSpan({
      id: 'new-span',
      traceId: 'b'.repeat(32),
      name: 'http.request',
      service: 'api',
      submissionId: 'sub',
      startedAt: '2026-12-22T10:00:00.000Z',
      endedAt: '2026-12-22T10:00:00.200Z',
      durationMs: 200,
      attributes: {},
    });
    const trace = await service.getTrace('sub');
    assert.equal(trace.traceId, 'b'.repeat(32));
    assert.deepEqual(
      trace.spans.map((span) => span.id),
      ['new-span'],
    );
    assert.equal(trace.durationMs, 200);
  });

  test('getTrace keeps the judging trace when a later request is about the submission', async () => {
    const repository = new InMemoryObservabilityRepository();
    const service = new ObservabilityService({
      repository,
      logger: /** @type {any} */ ({ error: () => {} }),
      now: () => NOW,
    });
    /** @param {string} id @param {string} traceId @param {string} service_ @param {string} name @param {string} time */
    const span = (id, traceId, service_, name, time) =>
      service.recordSpan({
        id,
        traceId,
        name,
        service: service_,
        submissionId: 'sub',
        startedAt: time,
        endedAt: time,
        durationMs: 0,
      });
    await span(
      '1',
      'judging',
      'api',
      'http.request',
      '2026-12-22T10:00:00.000Z',
    );
    await span(
      '2',
      'judging',
      'worker',
      'judge.total',
      '2026-12-22T10:00:01.000Z',
    );
    await span(
      '3',
      'appeal',
      'api',
      'http.request',
      '2026-12-22T11:00:00.000Z',
    );
    const trace = await service.getTrace('sub');
    assert.equal(trace.traceId, 'judging');
    assert.equal(trace.spans.length, 2);
  });

  test('recordLog drops forbidden fields and redacts email-shaped values before storage', async () => {
    const repository = new InMemoryObservabilityRepository();
    const service = new ObservabilityService({ repository, now: () => NOW });
    await service.recordLog({
      service: 'api',
      event: 'test.event',
      message: `student ${STUDENT_EMAIL} logged in`,
      requestId: 'req-1',
      fields: {
        apiKey: 'sk-live-secret',
        llm_api_key: 'sk-live-secret-2',
        authorization: 'Bearer token-value',
        password: 'pw',
        jwtSecret: 'jwt-secret-value',
        prompt: 'PROMPT_SECRET_TEXT',
        source: 'SOURCE_SECRET_MARKER_9f3',
        email: STUDENT_EMAIL,
        studentName: 'Nguyen Van A',
        mssv: '23120190',
        inputTokens: 42,
        nested: { source: 'nested', ok: true, email: STUDENT_EMAIL },
      },
    });
    assert.equal(repository.logs.length, 1);
    const row = repository.logs[0];
    assert.equal(row.message, 'student [redacted-email] logged in');
    assert.deepEqual(row.fields, {
      inputTokens: 42,
      nested: { ok: true },
    });
    const raw = JSON.stringify(row);
    for (const forbidden of [
      'sk-live-secret',
      'token-value',
      'jwt-secret-value',
      'PROMPT_SECRET_TEXT',
      'SOURCE_SECRET_MARKER_9f3',
      STUDENT_EMAIL,
      'Nguyen Van A',
      '23120190',
    ]) {
      assert.ok(!raw.includes(forbidden), `stored log leaked ${forbidden}`);
    }
  });
});
