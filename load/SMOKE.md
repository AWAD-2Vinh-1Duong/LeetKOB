# T13 local verification — 2026-12-23

A temporary local PostgreSQL 16/API/worker/Caddy stack was used because the existing
local worker was not in `MODEL_OFF=1` mode. Existing containers were left running.
The temporary worker used the real existing `leetkob-sandbox` image with the unchanged
sandbox runner and `MODEL_OFF=1`; Caddy served self-signed HTTPS on localhost:14443.
Synthetic passwords/JWT configuration were generated in memory and passed through
environment variables, without printing them. Temporary containers/network were
removed afterward. No production traffic or real model calls were made.

Commands used for the package and seed (temporary API image received the new seed
script via `docker cp` before execution):

```bash
docker build -t leetkob-load:t13 -f load/Dockerfile load
docker cp backend/scripts/seed-loadtest.js t13-api:/app/backend/scripts/seed-loadtest.js
docker exec -e LOADTEST_PASSWORD t13-api node scripts/seed-loadtest.js
docker exec -e LOADTEST_PASSWORD t13-api node scripts/seed-loadtest.js
```

Both seeds reported 80 accounts and `loadtest-sorting`, `cpp`,
`load/fixtures/sort.cpp`. SQL confirmed `80|80|1` for users/enrollments/labs.
The users schema does not store synthetic display names/codes separately; these
are present in the seed's output manifest.

Smoke environment: `BASE_URL=https://localhost:14443/api`,
`LAB_ID=loadtest-sorting`, `LOADTEST_COUNT=3`, `POLL_TIMEOUT_SEC=120`,
`INSECURE_SKIP_TLS_VERIFY=true`, `OBSERVER_EMAIL=t13-observer@leetkob.dev`.
`LOADTEST_PASSWORD` and `OBSERVER_PASSWORD` were passed without literal values:

```bash
docker run --rm --network host \
  -e BASE_URL -e LAB_ID -e LOADTEST_COUNT -e LOADTEST_PASSWORD \
  -e POLL_TIMEOUT_SEC -e INSECURE_SKIP_TLS_VERIFY \
  -e OBSERVER_EMAIL -e OBSERVER_PASSWORD leetkob-load:t13
```

Final summary (milliseconds):

```json
{
  "accounts": 3,
  "auditedAccounts": 3,
  "accepted": 3,
  "finalJudged": 3,
  "judgedNotAccepted": 0,
  "terminalFailed": 0,
  "timeout": 0,
  "submissionHttpFailures": 0,
  "retries429": 0,
  "duplicateCount": 0,
  "duplicateAuditErrors": 0,
  "http5xx": 0,
  "submitStartSpreadMs": 1,
  "submitMs": { "p50": 17, "p95": 17.9 },
  "endToEndMs": { "p50": 3057, "p95": 3958.8 },
  "queueDrainMs": 4060,
  "modelSubmissions": 0,
  "modelCalls": 0,
  "actualModelCostUsd": 0,
  "telemetryErrors": 0,
  "thresholdsPassed": true
}
```

Zero model calls/cost were read via observer logs, consistent with `MODEL_OFF=1`.
All three iterations completed. This is a small local T13 smoke, **not** the T14
80-submission public deployment result or evidence of live model cost/alert firing.
