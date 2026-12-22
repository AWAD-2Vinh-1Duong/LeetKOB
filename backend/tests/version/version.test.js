import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { loadConfig, loadVersion } from '../../src/config.js';
import { InMemoryLabRepository } from '../../src/modules/labs/repository/labs.repository.memory.js';
import { InMemorySubmissionRepository } from '../../src/modules/submissions/repository/submissions.repository.memory.js';

const packageVersion = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
).version;
const env = {
  JWT_SECRET: 'test-version-secret-at-least-32-characters',
  DATABASE_URL: 'postgres://localhost/test',
};

/** @param {ReturnType<typeof loadVersion> | undefined} [versionInfo] */
function app(versionInfo) {
  return createApp({
    jwtSecret: env.JWT_SECRET,
    labRepository: new InMemoryLabRepository({ labs: [], enrollments: [] }),
    submissionRepository: new InMemorySubmissionRepository(),
    versionInfo,
  });
}

describe('GET /version', () => {
  test('returns only the configured public metadata without authentication', async () => {
    const versionInfo = loadConfig({
      ...env,
      APP_COMMIT_SHA: ' abc1234567890 ',
      APP_VERSION: ' 1.2.3 ',
      APP_TAG: ' pa5 ',
    }).versionInfo;
    const res = await request(app(versionInfo)).get('/version');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /^application\/json/);
    assert.deepEqual(res.body, {
      commit: 'abc1234567890',
      version: '1.2.3',
      tag: 'pa5',
    });
  });

  test('uses defaults for unset and blank environment variables', async () => {
    const expected = { commit: 'dev', version: packageVersion, tag: '' };
    for (const values of [
      {},
      {
        APP_COMMIT_SHA: ' ',
        APP_VERSION: '',
        APP_TAG: ' ',
      },
    ]) {
      const versionInfo = loadConfig({ ...env, ...values }).versionInfo;
      assert.deepEqual(loadVersion(values), expected);
      assert.deepEqual(versionInfo, expected);
      const res = await request(app(versionInfo)).get('/version');
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, expected);
    }
    assert.deepEqual((await request(app()).get('/version')).body, expected);
  });
});
