import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const probe = fileURLToPath(
  new URL('../../src/probe-model.js', import.meta.url),
);

test('deploy probe checks model discovery, JSON meaning, timeout and exit status without leaking responses', async (t) => {
  const marker = 'private-test-marker';
  let calls = 0;
  let content = '{"ok":true}';
  const server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url === '/v1/models')
      return res.end(JSON.stringify({ data: [{ id: 'demo' }] }));
    if (req.url !== '/v1/chat/completions' || req.method !== 'POST')
      return res.writeHead(404).end();
    calls++;
    if (content === 'hang') return;
    if (content === 'error') return res.end(JSON.stringify({ error: marker }));
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
  await new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve(null)),
  );
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const run = (model = 'demo', timeout = '3000') =>
    promisify(execFile)(process.execPath, [probe], {
      timeout: 6000,
      env: {
        LLM_BASE_URL: 'http://127.0.0.1:' + address.port + '/v1',
        LLM_MODEL: model,
        LLM_API_KEY: marker,
        LLM_TIMEOUT_MS: timeout,
      },
    });
  /** @param {unknown} error */
  const safeFailure = (error) => {
    const failure = /** @type {{code:number,stdout:string,stderr:string}} */ (
      error
    );
    assert.equal(failure.code, 1);
    assert.doesNotMatch(failure.stdout + failure.stderr, new RegExp(marker));
    assert.match(failure.stderr, /probe failed/);
    return true;
  };
  await assert.rejects(run('missing'), safeFailure);
  assert.equal(calls, 0);
  const success = await run();
  assert.match(success.stdout, /probe passed/);
  assert.equal(calls, 1);
  for (content of ['error', marker, '{"ok":false}', '{"ok":true,"extra":1}'])
    await assert.rejects(run(), safeFailure);
  content = 'hang';
  await assert.rejects(run('demo', '300'), safeFailure);
  assert.equal(calls, 6);
});
