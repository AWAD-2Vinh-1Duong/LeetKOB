import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../../src/config.js';
import { ObservabilityService } from '../../src/modules/observability/service/observability.service.js';
import { InMemoryObservabilityRepository } from '../../src/modules/observability/repository/observability.repository.memory.js';

const start = Date.parse('2027-01-02T15:00:00Z');
function fixture() {
  const repository = new InMemoryObservabilityRepository();
  let time = start;
  const service = new ObservabilityService({
    repository,
    now: () => new Date(time),
    modelWindowMinutes: 2,
    modelFailureThreshold: 0.5,
  });
  /** @param {string} outcome */
  const call = (outcome, age = 0) => {
    const stamp = new Date(time - age).toISOString();
    return service.recordSpan({
      traceId: 'a'.repeat(32),
      name: 'model.call',
      service: 'worker',
      startedAt: stamp,
      endedAt: stamp,
      durationMs: 0,
      attributes: { outcome },
    });
  };
  return {
    repository,
    service,
    call,
    advance(/** @type {number} */ ms) {
      time += ms;
    },
  };
}

test('reject invalid model alert settings at startup', () => {
  const env = {
    JWT_SECRET: 'x'.repeat(32),
    DATABASE_URL: 'postgres://localhost/test',
  };
  for (const value of ['-0.1', '1.1', 'NaN'])
    assert.throws(
      () => loadConfig({ ...env, OBS_MODEL_FAILURE_THRESHOLD: value }),
      /OBS_MODEL_FAILURE_THRESHOLD/,
    );
  for (const value of ['0', '1.2', '1441', 'Infinity'])
    assert.throws(
      () => loadConfig({ ...env, OBS_MODEL_WINDOW_MINUTES: value }),
      /OBS_MODEL_WINDOW_MINUTES/,
    );
  const config = loadConfig({
    ...env,
    OBS_MODEL_FAILURE_THRESHOLD: '0.35',
    OBS_MODEL_WINDOW_MINUTES: '7',
  });
  assert.equal(config.obsModelFailureThreshold, 0.35);
  assert.equal(config.obsModelWindowMinutes, 7);
});

test('model alert distinguishes no data, healthy, threshold equality, breach, cooldown and recovery', async () => {
  const { service, repository, call, advance } = fixture();
  assert.equal((await service.getOverview()).modelAlert.rate, null);
  await call('timeout', 120001);
  await call('ok');
  assert.equal(await service.checkModelAlert(), null);
  await call('schema');
  assert.equal(await service.checkModelAlert(), null);
  await call('timeout');
  await call('model-error');
  const fired = await service.checkModelAlert();
  assert.equal(fired?.rule, 'model-failure-rate');
  assert.equal(fired.value, 0.75);
  assert.equal(fired.threshold, 0.5);
  assert.equal(repository.logs[0].event, 'alert.fired');
  assert.equal(repository.logs[0].time, fired.firedAt);
  assert.equal(repository.logs[0].fields.rule, fired.rule);
  assert.equal(await service.checkModelAlert(), null);
  await repository.insertAlert({
    rule: 'judge-slo-breach',
    value: 61,
    threshold: 60,
    message: 'late',
    firedAt: new Date(start).toISOString(),
  });
  const { alert, modelAlert } = await service.getOverview();
  assert.equal(modelAlert.breached, true);
  assert.equal(modelAlert.calls, 4);
  assert.equal(modelAlert.failures, 3);
  assert.equal(modelAlert.lastFiredAt, fired.firedAt);
  assert.deepEqual(modelAlert.history, [fired]);
  assert.deepEqual(
    alert.history.map((a) => a.rule),
    ['judge-slo-breach'],
  );
  advance(60000);
  assert.ok(await service.checkModelAlert());
  advance(60001);
  assert.equal((await service.getOverview()).modelAlert.breached, false);
  assert.equal(await service.checkModelAlert(), null);
});

test('the API timer alerts on a model failure even with a healthy queue', async () => {
  const { service, repository, call } = fixture();
  await call('model-error');
  const stop = service.startAlertMonitor(5);
  try {
    const deadline = Date.now() + 1000;
    while (!repository.logs.length && Date.now() < deadline)
      await new Promise((resolve) => setTimeout(resolve, 10));
    assert.deepEqual(
      repository.alerts.map((a) => a.rule),
      ['model-failure-rate'],
    );
  } finally {
    stop();
  }
});
