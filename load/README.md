# PA5 T13: reproducible submission burst

The API supports **`cpp` only**. `fixtures/sort.cpp` implements recursive merge sort
and passes the dedicated lab's ordinary and empty-input tests. The lab has one hard
constraint (no `std::sort`) and one semantic constraint (recursive merge sort), so
Accepted submissions reach constraint grading/model evaluation when a model is enabled.
With `MODEL_OFF=1`, the semantic result is `unsure`; model calls and spend should be zero.
No runner/sandbox settings are changed: all nine protections remain enabled.

## Seed (operator, local/staging database)

Set `DATABASE_URL` in your shell using your normal secure configuration. Do not print
or commit it. Run from the repository root after existing migrations are applied:

```bash
read -rsp 'Synthetic account password: ' LOADTEST_PASSWORD; echo
export LOADTEST_PASSWORD
export LOADTEST_COUNT=80 LOADTEST_EMAIL_DOMAIN=leetkob.dev
export LOADTEST_LAB_ID=loadtest-sorting
node backend/scripts/seed-loadtest.js
# Repeat to verify idempotency; existing student passwords are updated to the supplied value.
node backend/scripts/seed-loadtest.js
```

Alternatively, after building the API image containing the script:

```bash
docker compose exec -T -e LOADTEST_PASSWORD -e LOADTEST_COUNT \
  -e LOADTEST_EMAIL_DOMAIN -e LOADTEST_LAB_ID api node scripts/seed-loadtest.js
```

Seed defaults: count 80 (range 1..1000), domain `leetkob.dev`, lab ID
`loadtest-sorting`. `LOADTEST_PASSWORD` is mandatory. `LOADTEST_LAB_SLUG` is an alias
for the lab ID when `LOADTEST_LAB_ID` is absent (the schema has no slug column).
A transaction and advisory lock protect reruns; account email/enrollment keys are
unique. A dedicated class/lab is created with a deadline at least seven days ahead.
An existing published lab or unrelated lab ID is refused; use a new ID instead.
The seed does not remove submissions or unpublish labs. Use the same fixture for a
previously seeded dedicated lab; do not manually replace its tests/constraints.

Accounts are `loadtest01@<domain>` through `loadtest80@<domain>` by default. The
schema has no name/student-code columns; the output manifest supplies synthetic
`Load Test Student XX` names and `LTXXX` codes, while users have stable IDs derived
from that code and email. No password is printed. Count, lab ID, language and
fixture path are printed in the manifest.

## Build and run

```bash
docker build -t leetkob-load:t13 -f load/Dockerfile load
export BASE_URL=https://172.198.70.170.sslip.io/api
export LAB_ID=loadtest-sorting LOADTEST_COUNT=80
export LOADTEST_RUN_ID="burst-$(date -u +%Y%m%dT%H%M%SZ)"
# Optional: enter existing observer/admin credentials; never pass model API keys.
read -rp 'Observer email: ' OBSERVER_EMAIL
read -rsp 'Observer password: ' OBSERVER_PASSWORD; echo
export OBSERVER_EMAIL OBSERVER_PASSWORD
docker run --rm -e BASE_URL -e LAB_ID -e LOADTEST_COUNT -e LOADTEST_RUN_ID \
  -e LOADTEST_PASSWORD -e OBSERVER_EMAIL -e OBSERVER_PASSWORD leetkob-load:t13
```

`BASE_URL` is the **API base**, including `/api` through Caddy (or e.g.
`http://api:3000` directly). Lab must be unpublished, open and accessible to every
student. Observer credentials must both be supplied or both absent; leave both
unset for a run without telemetry. The container needs only network access, no
mounts. Setup pre-authenticates students and reads paginated baseline submissions;
this is outside burst timing (setup timeout five minutes). Each VU submits once.
The measured burst has a maximum duration of `POLL_TIMEOUT_SEC` (default 900,
maximum 900). Setup time is additional; use a smaller polling budget if an external
15-minute limit includes setup.

Optional configuration:

| Variable                   | Default / meaning                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------- |
| `LOADTEST_EMAIL_PREFIX`    | `loadtest` (seed always uses this prefix)                                           |
| `LOADTEST_EMAIL_DOMAIN`    | `leetkob.dev` (must match seed)                                                     |
| `SUBMISSION_LANG`          | `cpp`; other values fail early                                                      |
| `SUBMISSION_CODE_PATH`     | `./fixtures/sort.cpp`; path **inside image**, add custom fixtures before rebuilding |
| `POLL_TIMEOUT_SEC`         | `900`; includes submission, retries and polling                                     |
| `INSECURE_SKIP_TLS_VERIFY` | `false`; set `true` **only for local self-signed HTTPS**                            |
| `LOADTEST_RUN_ID`          | timestamp from setup; use an explicit unique value for SQL reconciliation           |

`Idempotency-Key` is enforced by `POST /labs/:labId/submissions` (1..255 printable
ASCII characters; missing key returns 400). Keys `load-<run ID>-<VU ID>` are stable
across up to six attempts; only 429 is retried with bounded exponential backoff.
New bursts require new run IDs. Reusing an old run ID intentionally replays old
submissions and fails the new-submission audit. Initial submissions must start
within ten seconds of scenario start; unsuccessful HTTP/transport requests are
reported as losses, never silently counted as Accepted. The report's HTTP key `0`
includes transport errors, malformed successes and otherwise unlisted statuses.

`GET /submissions/:id`: `queued`, `compiling`, `running` are nonterminal;
`judged` and `failed` are terminal. The harness separately fails a judged result
whose `accepted` is not true. Duplicate verification paginates
`GET /labs/:labId/submissions/mine`, comparing new IDs with setup's baseline.
Counts are per account per burst; previous runs do not count as duplicates.
Thresholds require all accounts accepted, judged, audited, with no duplicates,
non-Accepted judged results, 5xx, audit errors, telemetry errors or interrupted
iterations. k6 exits nonzero if thresholds fail. A 429 retry is counted separately.

Summary includes submission and end-to-end median/p95, queue drain (scenario start
to last observed terminal status, including polling resolution), failures, audits,
model calls/submissions and real cost. With observer credentials, per-submission
`GET /observability/logs?submissionId=<id>&limit=200` is filtered to `model.call`;
`fields.costUsd` is summed, including repeated attempts. A full 200-row response is
flagged incomplete because this endpoint has no cursor. Without credentials the
model totals are `null`, **not guessed zero**. Global `/observability/overview`
metrics are not attributed to this burst because they include unrelated traffic.

Operator SQL for independent run-scoped totals (substitute the actual run ID):

```sql
SELECT count(*) AS model_calls,
       count(DISTINCT c.submission_id) AS model_submissions,
       coalesce(sum(c.cost_usd), 0) AS actual_model_cost_usd
FROM llm_call_logs c JOIN submissions s ON s.id = c.submission_id
WHERE s.lab_id = '<LAB_ID>'
  AND s.idempotency_key LIKE 'load-<LOADTEST_RUN_ID>-%';
```

## Local smoke (three students, real sandbox)

Use a local API/worker database with `MODEL_OFF=1` set on that worker, all normal
sandbox limits and the `leetkob-sandbox` image available. Do not repoint a live
worker at another database. For an existing local Caddy HTTPS listener on port 443:

```bash
export LOADTEST_COUNT=3
node backend/scripts/seed-loadtest.js
export BASE_URL=https://localhost/api LAB_ID=loadtest-sorting
export POLL_TIMEOUT_SEC=120 INSECURE_SKIP_TLS_VERIFY=true
export LOADTEST_RUN_ID="smoke-$(date -u +%Y%m%dT%H%M%SZ)"
docker run --rm --network host -e BASE_URL -e LAB_ID -e LOADTEST_COUNT \
  -e LOADTEST_PASSWORD -e LOADTEST_RUN_ID -e POLL_TIMEOUT_SEC \
  -e INSECURE_SKIP_TLS_VERIFY -e OBSERVER_EMAIL -e OBSERVER_PASSWORD leetkob-load:t13
```

`--network host` is for local Linux localhost access; a remote deployment uses the
normal container network. Run 80 accounts and collect real model/alert evidence in
T14; this package does not claim that production test has happened.
