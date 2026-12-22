// A broken Docker is not a failed test: the student's mark must not depend on it (FAQ-04).
// Uses a fake `docker` on PATH, so it needs neither Docker nor the network.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInSandbox } from '../../src/modules/grading/service/sandbox-runner.js';

const realPath = process.env.PATH;
let dir = '';
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'leetkob-docker-'));
});
after(async () => {
  process.env.PATH = realPath;
  await rm(dir, { recursive: true, force: true });
});

/** @param {string} body */
async function fakeDocker(body) {
  await writeFile(join(dir, 'docker'), `#!/bin/sh\n${body}\n`);
  await chmod(join(dir, 'docker'), 0o755);
  process.env.PATH = `${dir}:${realPath}`;
}

test('no Docker daemon rejects instead of reporting a runtime error', async () => {
  await fakeDocker(
    'echo "docker: Cannot connect to the Docker daemon." >&2; exit 125',
  );
  await assert.rejects(runInSandbox({ source: 'x' }), /Sandbox unavailable/);
});

test('no docker command rejects', async () => {
  process.env.PATH = join(dir, 'empty');
  await assert.rejects(runInSandbox({ source: 'x' }), /Sandbox unavailable/);
});

test('a program that exits 125 itself is still a runtime error', async () => {
  await fakeDocker('cat >/dev/null; echo oops >&2; exit 125');
  const res = await runInSandbox({ source: 'x' });
  assert.equal(res.outcome, 'runtime-error');
});
