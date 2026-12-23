import http from 'k6/http';
import { sleep } from 'k6';
import exec from 'k6/execution';
import { Counter, Trend } from 'k6/metrics';

const count = Number(__ENV.LOADTEST_COUNT || 80);
const timeout = Number(__ENV.POLL_TIMEOUT_SEC || 900);
const base = (__ENV.BASE_URL || '').replace(/\/$/, '');
const lab = __ENV.LAB_ID;
const language = __ENV.SUBMISSION_LANG || 'cpp';
const source = open(__ENV.SUBMISSION_CODE_PATH || './fixtures/sort.cpp');
if (!base || !lab || !__ENV.LOADTEST_PASSWORD)
  throw new Error('BASE_URL, LAB_ID, LOADTEST_PASSWORD required');
if (
  !Number.isInteger(count) ||
  count < 1 ||
  count > 1000 ||
  !Number.isFinite(timeout) ||
  timeout < 1 ||
  timeout > 900
)
  throw new Error('Invalid count or timeout (maximum 900s)');
if (language !== 'cpp') throw new Error('Backend supports cpp only');
if (Boolean(__ENV.OBSERVER_EMAIL) !== Boolean(__ENV.OBSERVER_PASSWORD))
  throw new Error('Both observer credentials are required together');
const accepted = new Counter('burst_accepted');
const judged = new Counter('final_judged');
const failed = new Counter('terminal_failed');
const timedout = new Counter('poll_timeout');
const duplicates = new Counter('duplicate_count');
const auditErrors = new Counter('audit_errors');
const audited = new Counter('audited_accounts');
const notAccepted = new Counter('judged_not_accepted');
const retry429 = new Counter('retry_429');
const serverErrors = new Counter('http_5xx');
const submitLatency = new Trend('submit_latency_ms');
const endToEnd = new Trend('end_to_end_ms');
const submitOffset = new Trend('submit_start_offset_ms');
const drain = new Trend('queue_drain_ms');
const modelCalls = new Counter('model_calls');
const modelSubmissions = new Counter('model_submissions');
const modelCost = new Counter('model_cost_usd');
const telemetryErrors = new Counter('telemetry_errors');
const statusCodes = [
  0, 400, 401, 403, 404, 409, 413, 422, 429, 500, 502, 503, 504,
];
const rejected = Object.fromEntries(
  statusCodes.map((code) => [code, new Counter(`submit_failed_http_${code}`)]),
);
export const options = {
  insecureSkipTLSVerify: __ENV.INSECURE_SKIP_TLS_VERIFY === 'true',
  setupTimeout: '5m',
  scenarios: {
    burst: {
      executor: 'per-vu-iterations',
      vus: count,
      iterations: 1,
      maxDuration: `${timeout}s`,
      gracefulStop: '0s',
      exec: 'submitBurst',
    },
  },
  thresholds: {
    burst_accepted: [`count==${count}`],
    final_judged: [`count==${count}`],
    duplicate_count: ['count==0'],
    audit_errors: ['count==0'],
    audited_accounts: [`count==${count}`],
    iterations: [`count==${count}`],
    judged_not_accepted: ['count==0'],
    telemetry_errors: ['count==0'],
    http_5xx: ['count==0'],
    submit_start_offset_ms: ['max<=10000'],
  },
};
function params(token, remaining = 10000) {
  return {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${Math.max(1, Math.min(10000, remaining))}ms`,
  };
}
function body(res) {
  try {
    return res.json();
  } catch {
    return null;
  }
}
function get(path, token, remaining) {
  const res = http.get(`${base}${path}`, params(token, remaining));
  if (res.status >= 500) serverErrors.add(1);
  return res;
}
function login(email, password) {
  const res = http.post(
    `${base}/auth/login`,
    JSON.stringify({ email, password }),
    { headers: { 'Content-Type': 'application/json' }, timeout: '10s' },
  );
  if (res.status !== 200 || !body(res)?.token)
    throw new Error('Pre-login failed (credentials not printed)');
  return body(res).token;
}
function mine(token) {
  let cursor = '';
  const ids = [];
  do {
    const res = get(
      `/labs/${encodeURIComponent(lab)}/submissions/mine${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
      token,
    );
    const page = body(res);
    if (res.status !== 200 || !Array.isArray(page?.items))
      throw new Error('Submission audit unavailable');
    ids.push(...page.items.map((item) => item.id));
    cursor = page.nextCursor;
  } while (cursor);
  return ids;
}
export function setup() {
  const students = [];
  for (let i = 1; i <= count; i++) {
    const email = `${__ENV.LOADTEST_EMAIL_PREFIX || 'loadtest'}${String(i).padStart(2, '0')}@${__ENV.LOADTEST_EMAIL_DOMAIN || 'leetkob.dev'}`;
    const token = login(email, __ENV.LOADTEST_PASSWORD);
    const labRes = get(`/labs/${encodeURIComponent(lab)}`, token);
    if (labRes.status !== 200) throw new Error('Student cannot access lab');
    students.push({ token, before: mine(token) });
  }
  const observer = __ENV.OBSERVER_EMAIL
    ? login(__ENV.OBSERVER_EMAIL, __ENV.OBSERVER_PASSWORD)
    : null;
  const runId = __ENV.LOADTEST_RUN_ID || String(Date.now());
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(runId))
    throw new Error('Invalid LOADTEST_RUN_ID');
  console.log(`Burst run ID: ${runId}`);
  return {
    students,
    observer,
    runId,
  };
}
export function submitBurst(data) {
  const student = data.students[exec.vu.idInTest - 1];
  const start = Date.now();
  const stop = Number(exec.scenario.startTime) + timeout * 1000;
  submitOffset.add(start - Number(exec.scenario.startTime));
  // Initialize metrics even on failed/empty runs.
  for (const metric of [
    accepted,
    judged,
    failed,
    timedout,
    duplicates,
    auditErrors,
    audited,
    notAccepted,
    retry429,
    serverErrors,
    modelCalls,
    modelSubmissions,
    modelCost,
    telemetryErrors,
    ...Object.values(rejected),
  ])
    metric.add(0);
  const request = params(student.token);
  request.headers['Idempotency-Key'] = `load-${data.runId}-${exec.vu.idInTest}`;
  let res;
  for (
    let attempt = 0;
    attempt < 6 &&
    Date.now() < Math.min(stop, Number(exec.scenario.startTime) + 10000);
    attempt++
  ) {
    request.timeout = `${Math.max(1, Math.min(10000, stop - Date.now()))}ms`;
    res = http.post(
      `${base}/labs/${encodeURIComponent(lab)}/submissions`,
      JSON.stringify({ language, source }),
      request,
    );
    if (res.status >= 500) serverErrors.add(1);
    if (res.status !== 429) break;
    retry429.add(1);
    sleep(Math.min(0.1 * 2 ** attempt, 1));
  }
  submitLatency.add(Date.now() - start);
  if (!res || res.status < 200 || res.status >= 300 || !body(res)?.id) {
    (rejected[res?.status] || rejected[0]).add(1);
    try {
      const added = mine(student.token).filter(
        (value) => !student.before.includes(value),
      );
      duplicates.add(Math.max(0, added.length - 1));
      audited.add(1);
    } catch {
      auditErrors.add(1);
    }
    return;
  }
  accepted.add(1);
  const id = body(res).id;
  let terminal = false;
  while (Date.now() < stop) {
    const poll = get(
      `/submissions/${encodeURIComponent(id)}`,
      student.token,
      stop - Date.now(),
    );
    const state = body(poll);
    if (poll.status === 200 && ['judged', 'failed'].includes(state?.status)) {
      terminal = true;
      if (state.status === 'judged') {
        judged.add(1);
        if (state.accepted !== true) notAccepted.add(1);
      } else failed.add(1);
      endToEnd.add(Date.now() - start);
      drain.add(Date.now() - Number(exec.scenario.startTime));
      break;
    }
    sleep(Math.min(1, Math.max(0, (stop - Date.now()) / 1000)));
  }
  if (!terminal) timedout.add(1);
  try {
    const added = mine(student.token).filter(
      (value) => !student.before.includes(value),
    );
    duplicates.add(Math.max(0, added.length - 1));
    if (!added.includes(id)) auditErrors.add(1);
    audited.add(1);
  } catch {
    auditErrors.add(1);
  }
  if (data.observer && terminal) {
    const logs = get(
      `/observability/logs?submissionId=${encodeURIComponent(id)}&limit=200`,
      data.observer,
    );
    const items = body(logs)?.items;
    if (logs.status !== 200 || !Array.isArray(items) || items.length >= 200)
      telemetryErrors.add(1);
    else {
      const calls = items.filter((item) => item.event === 'model.call');
      modelCalls.add(calls.length);
      modelSubmissions.add(calls.length > 0 ? 1 : 0);
      modelCost.add(
        calls.reduce((sum, item) => sum + Number(item.fields?.costUsd || 0), 0),
      );
    }
  }
}
export function handleSummary(data) {
  const value = (name, key = 'count') =>
    data.metrics[name]?.values[key] ?? null;
  const report = {
    run: 'load burst',
    accounts: count,
    runId: __ENV.LOADTEST_RUN_ID || 'automatic; see setup output',
    auditedAccounts: value('audited_accounts'),
    judgedNotAccepted: value('judged_not_accepted'),
    retries429: value('retry_429'),
    accepted: value('burst_accepted'),
    finalJudged: value('final_judged'),
    failed: {
      terminal: value('terminal_failed'),
      timeout: value('poll_timeout'),
      http: Object.fromEntries(
        statusCodes.map((code) => [code, value(`submit_failed_http_${code}`)]),
      ),
    },
    duplicateCount: value('duplicate_count'),
    duplicateAuditErrors: value('audit_errors'),
    http5xx: value('http_5xx'),
    submitStartSpreadMs: value('submit_start_offset_ms', 'max'),
    submitMs: {
      p50: value('submit_latency_ms', 'med'),
      p95: value('submit_latency_ms', 'p(95)'),
    },
    endToEndMs: {
      p50: value('end_to_end_ms', 'med'),
      p95: value('end_to_end_ms', 'p(95)'),
    },
    queueDrainMs: value('queue_drain_ms', 'max'),
    modelSubmissions: __ENV.OBSERVER_EMAIL ? value('model_submissions') : null,
    modelCalls: __ENV.OBSERVER_EMAIL ? value('model_calls') : null,
    actualModelCostUsd: __ENV.OBSERVER_EMAIL ? value('model_cost_usd') : null,
    telemetryErrors: value('telemetry_errors'),
    note: 'Model totals sum per-submission GET /observability/logs model.call fields.costUsd, including retries. Without observer credentials use that endpoint or the run-scoped SQL in load/README.md. Interrupted iterations or telemetry/audit errors mean the report is incomplete.',
    thresholdsPassed: Object.values(data.metrics).every((metric) =>
      Object.values(metric.thresholds || {}).every((t) => t.ok),
    ),
  };
  return { stdout: JSON.stringify(report, null, 2) + '\n' };
}
