# PA#5 T14 — Public 80-submission load test

Run #2 passed: 80 submissions from 80 distinct students reached a final judged
result in **628.909 seconds (10m28.909s)**, within the 900-second limit, with zero
duplicates, HTTP 5xx, 429 retries, duplicate-audit errors or telemetry errors.
Run #1 failed because the VM lacked the sandbox image; that failure is retained below.

## Evidence, target and setup

- Date: **2026-12-23**. Run IDs embed epoch seconds corresponding to approximately
  **17:00:06 +07:00** (Run #1) and **17:17:50 +07:00** (Run #2). These are run-ID
  creation times, not independently recorded first-POST timestamps. Screenshot desktop
  clocks span 17:18–17:38; dashboard alerts are shown in local time (+07:00).
- Public Azure VM: `https://172.198.70.170.sslip.io`; API base
  `https://172.198.70.170.sslip.io/api`; valid public TLS, no `-k` or insecure TLS override.
- Version endpoint: `/api/version`. "commit":"2a3d351f06d65a621cfc862a74d012f1ef39c616","version":"0.1.0"
  Git tag. T13 implementation commit `2a3d351` identifies the harness source.
- Post-run observation (2026-12-23 19:22:14 +07:00 / 12:22:14 UTC): public `GET /api/version`
  and `/version` returned
  `{"commit":"1707f5d7475703d52bb15f5441fbbbd282801c88","version":"0.1.0","tag":"pa5"}`
  (HTTP 200 through Caddy). This was captured after Run #2, so it records the revision the
  VM served at that check, not a run-start capture. Code-wise `1707f5d` and `49554d5` are
  identical: `git diff 1707f5d..49554d5` only adds docs, `load/RESULT.md` and its assets.
  The git tag `pa5` is still created in T17; the tag field above is the `APP_TAG` build
  argument the operator passed to Compose.
- Container: [`Dockerfile`](./Dockerfile), based on `grafana/k6:1.4.2`;
  [`submit-burst.js`](./submit-burst.js), `LOADTEST_COUNT=80`, `POLL_TIMEOUT_SEC=900`.
  Fixture: [`fixtures/sort.cpp`](./fixtures/sort.cpp), language `cpp`, dedicated lab
  `loadtest-sorting`, 80 synthetic student accounts authenticated in setup.
- Real LLM evaluation enabled (`MODEL_OFF` off). The project config names DeepSeek
  V4.1 Flash via 9router; the later production model-log sample below records the ID,
  while the supplied original k6 summary does not.
  All **nine sandbox constraints remained enabled**, including network isolation,
  CPU/wall time, memory, PID/output limits, non-root execution, no host/socket access,
  and no secrets inside the sandbox. Run #1 never got as far as executing that image.
- Post-run observability sample (`docs/tasks/PA5/submission/assets/observability-evidence-2026-12-23.json`,
  `modelCallLogs`, newest 200 info logs at 19:23 +07) contains 6 `model.call` rows for lab
  `loadtest-sorting` with `model: "ocg/deepseek-v4.1-flash"`, `outcome: "ok"` (e.g.
  17:27:46 +07, 2480 input / 963 output tokens, $0.00075984, 9037 ms), alongside overview
  `model.count: 80`, `model.errors: 0`, `model.timeouts: 0`, `spend.totalUsd: 0.043382`.
- Provenance: numeric k6 summaries, Run #1 worker error and SQL result were supplied by
  the operator with this reporting task. The Run #2 images below were inspected directly.
  The local notes `personal/pa5/what-i-ve-done/T14-lets-test.md` describe the procedure;
  - original full Run #2 k6 log file: LeetKOB/load/log-file.md. JSON below is
    an excerpt of the supplied summary fields, not a newly executed or complete raw log.
    The separate [`SMOKE.md`](./SMOKE.md) describes the earlier local T13 check only.

### VPS capacity (operator-provided, not a utilization measurement)

The operator supplied the following VM configuration for interpreting Run #2. These
are configuration facts, not sampled CPU/RAM usage during that historical run.

| Property                        | Operator-provided value                           |
| ------------------------------- | ------------------------------------------------- |
| Azure VM size                   | Standard B2as v2                                  |
| Allocated vCPUs                 | 2                                                 |
| Memory                          | 8 GiB                                             |
| Threads per core                | 2; this does not turn the allocation into 4 vCPUs |
| Operating system                | Linux, Ubuntu 24.04                               |
| VM generation / architecture    | V2 / x64                                          |
| Azure VM agent status / version | Ready / 2.16.0.2                                  |

The API, PostgreSQL, worker, sandbox containers, Caddy and 9router share this VM.
The size and agent status alone cannot establish CPU saturation, RAM headroom,
burst-credit availability or provider rate-limit behavior. No CPU-percent, GiB-used
or provider-429 values are backfilled as historical measurements.

### Reproduction commands (credentials omitted)

From the repository root, with an unpublished/future-deadline lab seeded as described
in [`README.md`](./README.md), and credentials already supplied securely through the
shell as `$LOADTEST_PASSWORD` and `$OBSERVER_PASSWORD`:

```bash
curl -sS https://172.198.70.170.sslip.io/api/version
docker build -t leetkob-load -f load/Dockerfile load
export BASE_URL=https://172.198.70.170.sslip.io/api
export LAB_ID=loadtest-sorting LOADTEST_COUNT=80 POLL_TIMEOUT_SEC=900
export INSECURE_SKIP_TLS_VERIFY=false
export LOADTEST_RUN_ID="pa5-run2-$(date +%s)"
# OBSERVER_EMAIL is an existing observer/admin account; no credentials are embedded.
docker run --rm -e BASE_URL -e LAB_ID -e LOADTEST_COUNT -e POLL_TIMEOUT_SEC \
  -e INSECURE_SKIP_TLS_VERIFY -e LOADTEST_RUN_ID -e LOADTEST_PASSWORD \
  -e OBSERVER_EMAIL -e OBSERVER_PASSWORD leetkob-load
```

Use a fresh run ID, rather than replaying either historical run. This is a reproducible
command template matching the harness; the complete original shell transcript was not
provided. No extra volume mounts are needed. The harness gives each VU one iteration,
reuses `load-<run ID>-<VU ID>` on bounded 429 retries, polls until `judged`/`failed`, and
compares paginated `GET /labs/:labId/submissions/mine` against its setup baseline.
Setup/pre-login time is outside the measured scenario; allow for that if imposing an
external 15-minute wall-clock budget. Do not disable TLS verification on the VM.

## Comparison

| Metric                                    | Run #1: `pa5-run1-1798020006` | Run #2: `pa5-run2-1798021070` |
| ----------------------------------------- | ----------------------------: | ----------------------------: |
| Accounts / HTTP accepted                  |                       80 / 80 |                       80 / 80 |
| Final judged                              |                             0 |                            80 |
| Terminal failed / polling timeout         |                        80 / 0 |                         0 / 0 |
| HTTP 5xx / 429 retries                    |                         0 / 0 |                         0 / 0 |
| Duplicate count                           |                             0 |                             0 |
| Duplicate-audit errors / telemetry errors |                  Not supplied |                         0 / 0 |
| Submission start spread                   |                        150 ms |                        114 ms |
| Submit p50 / p95                          |               811.5 / 1209 ms |               879 / 1100.5 ms |
| End-to-end p50 / p95                      |         135128 / 251667.85 ms |        325196.5 / 600092.5 ms |
| Queue drain                               |         263583 ms (4m23.583s) |        628909 ms (10m28.909s) |
| Submissions reaching model                |  Not supplied (model calls 0) |                            80 |
| Model calls                               |                             0 |                            80 |
| Actual model cost                         |                            $0 |                    $0.0433824 |
| Thresholds passed                         |                         false |                          true |

HTTP acceptance means admission to the queue, not successful judging. Run #1's shorter
terminal time reflects failure, not better performance. Run #2's p95 is therefore not a
valid performance-regression comparison against Run #1's failed-job p95.

## Run #1 — Missing sandbox image

All 80 requests were accepted by the API, but every job ended `failed`. `worker-1`
failed at `sandbox-runner.js:235` (`JudgeWorkerService.runInSandbox`):
`leetkob-sandbox:latest` did not exist locally on the Azure VM, and Docker Hub returned
`pull access denied`. No model calls occurred. The failure was a missing deployment
artifact, not an HTTP ingestion error or a reason to weaken sandbox protections.

The `judge-slo-breach` rule (`> 60s`) fired four times while the queue aged, with
judge p95 reported as 0s:

| Local alert time (+07:00) | Oldest queued job / alert value | Judge p95 |
| ------------------------- | ------------------------------: | --------: |
| 17:01 (05:01 PM)          |                         60.123s |        0s |
| 17:02 (05:02 PM)          |                        119.896s |        0s |
| 17:03 (05:03 PM)          |                        179.607s |        0s |
| 17:04 (05:04 PM)          |                         239.47s |        0s |

Fix executed by the operator on the VM:

```bash
docker build -t leetkob-sandbox:latest -f backend/Dockerfile.sandbox backend
```

This built the missing local image. **No application-code optimization commit was
needed or recorded**; no sandbox constraints were disabled. Run #2 is the successful
retest after this infrastructure fix. The screenshot captured early in Run #2 still
shows the four earlier alert firings, so they must not be counted as Run #2 events.

## Run #2 — Passed and independently checked

All 80 requests reached final judged status. The 114ms initial start spread is well
inside the 10-second burst requirement; 628909ms drain time is inside 15 minutes.
Observer-backed, run-scoped log aggregation reports 80 model submissions, 80 calls
and **$0.0433824** actual spend. This is measured run cost, not an estimate.

The operator additionally ran this PostgreSQL duplicate check on the Azure VM:

```sql
SELECT COUNT(*) AS total_rows, COUNT(DISTINCT student_id) AS distinct_students
FROM submissions
WHERE idempotency_key LIKE 'load-pa5-run2-1798021070-%';
```

Reported result:

```text
total_rows | distinct_students
80         | 80
```

Together with the harness's per-account baseline audit, this confirms one submission
per student for this burst and zero duplicates.

### Dashboard cross-check and alert behavior

- After approximately 7–8 minutes, the UI shows **1577.53 requests/min** and queue
  depth **24**. The request card is a rolling 15-minute average (`total / 15`), not
  an instantaneous request rate; prior traffic and dashboard refreshes also contribute.
- At about 2–3 minutes, a screenshot shows queue depth **62**. The operator described
  this as a peak, but the supplied earlier screenshots visibly show **77** then **67**.
  Thus **77 is the largest captured depth**; the true peak immediately after admission
  was not captured. We do not label the 62 snapshot as the run's peak.
- Final UI snapshot: queue **0**, **80** model calls, spend **$0.043382** (rounded),
  judge p50 **321.28s** / p95 **598.88s**, and **320 judged (24h)**. These dashboard
  windows are cumulative, not 320 submissions from this burst. They need not exactly
  match k6's run-specific p50 **325.1965s** / p95 **600.0925s**, which also include HTTP
  and polling observation time.
- The Run #2 alert history includes values **61.668s, 121.547s, 181.336s, 241.331s,
  301.313s, 361.305s, 421.093s** at 17:18–17:24. Later entries at 17:35–17:37 show
  p95 **613.678s** while oldest queued age is **0s**. This is expected: the rule uses
  `max(recent successful judge p95, oldest queued age)`, so a drained queue does not
  immediately clear a recent latency breach. The current card's p95 598.88s and
  historic alert's 613.678s reflect different evaluation times/windows.
- Images demonstrate real alert history. A post-run read-only export of
  `GET /observability/overview` and `GET /observability/logs?level=error&limit=200` at
  19:23 +07 (`docs/tasks/PA5/submission/assets/observability-evidence-2026-12-23.json`)
  contains 28 `obs_logs` rows with `event: "alert.fired"` (17:02:11–17:42:57 +07) and
  **20/20** entries retained in `alert.history` match exactly on timestamp and value
  (including every Run #2 firing from 17:23:56 onward). The earlier Run #2 log rows
  (17:18:56–17:22:56, values 61.668s–301.313s) are in the same export and match the
  screenshots; the 17:01 row is older than the 200-row query window and remains shown in
  the Run #1 alert-history screenshot only.

## Bottleneck and next steps

The Run #2 profile is consistent with **serial/FIFO worker queue drain**:
`628.909 / 80 ≈ 7.86 seconds/job`, or `80 / 628.909 ≈ 0.127 jobs/second`.
Its `p50 / drain ≈ 51.7%` and `p95 / drain ≈ 95.4%` are characteristic of jobs waiting
behind earlier jobs. These are effective throughput estimates from total drain time,
not direct CPU profiles or isolated per-job service-time measurements.

API ingestion is not the evidenced primary bottleneck: submit p95 is about **1.1s**,
with **zero 5xx and zero 429 retries**, while most end-to-end time is queue/judge work.
No CPU/RAM utilization trace was supplied, so we cannot claim CPU, memory or 9router
rate limits individually saturated. Successful calls include sandbox compile/run,
hard-rule checks and real model evaluation.

The **1500+ requests/min** display reflects substantial repeated polling from 80 VUs
(as jobs finish, active pollers decrease), plus dashboard refreshes and earlier
traffic in the 15-minute window. It is not 1500 submissions/min. Real student UI uses
`GET /submissions/:id/events` SSE, which replaces repeated status GETs with a persistent
stream plus heartbeats/reconnects, reducing polling traffic; it does not accelerate
the judge queue itself.

Completing all 80 within 15 minutes satisfies the load-test completion objective,
but **does not satisfy the 95%-within-60s SLO** on this single-VPS configuration.
Alerts firing under that burst are valid evidence of the latency trade-off with all
nine constraints and real model calls retained; passing k6 thresholds is not proof
of meeting the SLO. The final screenshot reports the model cap as unset, so this
report does not claim a protective spending cap was configured for these runs.

If lower latency is required, increase worker concurrency/replicas gradually while
monitoring VPS CPU/RAM, PostgreSQL pool/queue age, model latency/cost and 9router
rate limits. Measure before and after at each concurrency level; keep every sandbox
constraint and human review gate. Add a deploy preflight that checks/builds the
sandbox image before accepting the burst. These are follow-up proposals, not changes
implemented or benchmarked in this reporting task. No invented optimization commit
or additional production run is claimed.

### Additional indicators derived from the recorded Run #2

These values are arithmetic derived from the recorded k6 summary, rather than new
profiling samples. They do not change the original JSON excerpts or screenshots.

| Indicator                               | Calculation              |                    Derived value |
| --------------------------------------- | ------------------------ | -------------------------------: |
| Effective batch throughput              | 80 / 628.909 seconds     | 0.1272 submissions/s (7.632/min) |
| Drain time per completed job            | 628.909 / 80             |                      7.8614s/job |
| Median completion position in batch     | 325.1965 / 628.909       |             51.71% of drain time |
| p95 completion position in batch        | 600.0925 / 628.909       |             95.42% of drain time |
| Margin to the 900-second scenario limit | 900 - 628.909            |             271.091s (4m31.091s) |
| Scenario budget consumed                | 628.909 / 900            |                           69.88% |
| Actual model cost per submission        | $0.0433824 / 80          |                      $0.00054228 |
| API ingestion p95                       | Recorded 1100.5ms / 1000 |                          1.1005s |

### Profiling gaps and explicitly hypothetical concurrency projection

| Requested indicator                 | What is actually supported by this run                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| CPU average / p95 / peak            | Not measured; cannot infer from 2 vCPUs or queue latency.                                                     |
| RAM average / peak / available      | Not measured; 8 GiB is capacity, not consumption.                                                             |
| CPU credits / throttling            | Not captured; no conclusion about credit exhaustion.                                                          |
| PostgreSQL pool saturation          | Not measured.                                                                                                 |
| Provider / 9router HTTP 429 count   | Not recorded separately. k6 retry count 0 concerns the submission API, not the model endpoint.                |
| Model outcomes                      | Post-run overview records 80 calls, 0 errors and 0 timeouts; this is not an independent provider-429 counter. |
| Parallel-worker before/after result | No concurrency optimization experiment was executed or recorded.                                              |
| Optimization commit                 | None recorded; building the missing sandbox image was an operational fix.                                     |

For planning only, assume the observed batch was effectively serial, the workload
and average job service time remain identical, and a second worker causes no CPU,
RAM, database or model-rate contention. Dividing the observed duration by two gives
an **idealized projection**, not a benchmark or guaranteed speedup:

| Scenario                               |      Drain duration |           Throughput | Evidence status                                                                                        |
| -------------------------------------- | ------------------: | -------------------: | ------------------------------------------------------------------------------------------------------ |
| Recorded Run #2                        |            628.909s | 0.1272 submissions/s | Measured batch; worker parallelism inferred from FIFO profile, not captured as a replica-count export. |
| Hypothetical 2-way parallel processing | 314.455s (~5m14.5s) | 0.2544 submissions/s | Arithmetic projection only; not run on the VPS.                                                        |

This model does **not** predict actual CPU/RAM usage or per-submission latency.
Even the idealized batch remains longer than 60s, so it is not evidence that the
SLO would pass. On a shared 2-vCPU/8-GiB VM, contention or provider limits may reduce
or eliminate the projected gain. An actual comparison requires a fresh run with
CPU/RAM samples, explicit replica count and run-scoped k6/model metrics. Commit
references must point to real changes if such changes are later made; none is
invented here. These planning values must not be copied into the measured-results
table, original k6 JSON, or rubric evidence as experimental results.

## Screenshots — Run #2 sequence

Images are unmodified copies of all nine inspected PNGs in
`personal/pa5/what-i-ve-done/test-lan2/`. Originals remain in place. Source-to-report
mapping is listed with each caption; visible observer identity is synthetic and no
password, API key or token is visible in these images.

![17:18 snapshot: queue 77, 2 model calls; the four alert firings shown are inherited from Run #1, not four new Run #2 events.](./assets/run2-early-queue-77-prior-alert-history.png)

17:18 snapshot: queue 77, 2 model calls; the four alert firings shown are inherited from Run #1, not four new Run #2 events. Source: `1-luu-y-alert-lantrc.png`.

![17:19 snapshot: first Run #2 alert at 17:18, value 61.668s; queue 67. Old Run #1 entries remain visible.](./assets/run2-first-alert-queue-67.png)

17:19 snapshot: first Run #2 alert at 17:18, value 61.668s; queue 67. Old Run #1 entries remain visible. Source: `2-alert-xuat-hien.png`.

![17:20 snapshot, about 2–3 minutes into the burst: queue 62, request rate 704.62/min, second Run #2 alert value 121.547s. This is not the observed peak.](./assets/run2-queue-62-second-alert.png)

17:20 snapshot, about 2–3 minutes into the burst: queue 62, request rate 704.62/min, second Run #2 alert value 121.547s. This is not the observed peak. Source: `3-alert-lan-2.png`.

![17:21 snapshot: queue 54, 25 model calls, alert value 181.336s at 17:20.](./assets/run2-queue-54-third-alert.png)

17:21 snapshot: queue 54, 25 model calls, alert value 181.336s at 17:20. Source: `4-alert-lan-3.png`.

![17:22 snapshot: queue 47, 32 model calls, alert value 241.331s at 17:21.](./assets/run2-queue-47-fourth-alert.png)

17:22 snapshot: queue 47, 32 model calls, alert value 241.331s at 17:21. Source: `5-alert-lan-4.png`.

![17:23 snapshot: queue 41, 38 model calls, alert value 301.313s at 17:22.](./assets/run2-queue-41-fifth-alert.png)

17:23 snapshot: queue 41, 38 model calls, alert value 301.313s at 17:22. Source: `6-alert-lan-5.png`.

![17:24 snapshot: queue 33, 46 model calls; terminal shows 46–47 completed iterations. Alert value 361.305s at 17:23.](./assets/run2-queue-33-sixth-alert.png)

17:24 snapshot: queue 33, 46 model calls; terminal shows 46–47 completed iterations. Alert value 361.305s at 17:23. Source: `7-alert-lan-6.png`.

![17:25 snapshot: 1577.53 requests/min, queue 24, 55 model calls, spend $0.02977; alert value 421.093s at 17:24.](./assets/run2-request-rate-1577-queue-24.png)

17:25 snapshot: 1577.53 requests/min, queue 24, 55 model calls, spend $0.02977; alert value 421.093s at 17:24. Source: `8-alert-lan-7.png`.

![17:38 snapshot: queue 0; judge p50 321.28s/p95 598.88s; 320 judged (24h), 80 model calls and $0.043382 spend. Alert history at 17:35–17:37 records p95 613.678s despite oldest queued job age 0s.](./assets/run2-final-judge-spend-alert-history.png)

17:38 snapshot: queue 0; judge p50 321.28s/p95 598.88s; 320 judged (24h), 80 model calls and $0.043382 spend. Alert history at 17:35–17:37 records p95 613.678s despite oldest queued job age 0s. Source: `9-last-10-alerts-0-exceeds.png`.

## k6 JSON excerpts

Only supplied fields are reproduced; omitted fields are not inferred. Times are milliseconds, costs USD. These excerpts are transcribed operator-provided results, not complete original stdout files.

### Run #1: `pa5-run1-1798020006`

```json
{
  "runId": "pa5-run1-1798020006",
  "accepted": 80,
  "finalJudged": 0,
  "failed": {
    "terminal": 80,
    "timeout": 0
  },
  "http5xx": 0,
  "retries429": 0,
  "duplicateCount": 0,
  "submitStartSpreadMs": 150,
  "submitMs": {
    "p50": 811.5,
    "p95": 1209
  },
  "endToEndMs": {
    "p50": 135128,
    "p95": 251667.85
  },
  "queueDrainMs": 263583,
  "modelCalls": 0,
  "actualModelCostUsd": 0,
  "thresholdsPassed": false
}
```

### Run #2: `pa5-run2-1798021070`

```json
{
  "runId": "pa5-run2-1798021070",
  "accepted": 80,
  "finalJudged": 80,
  "failed": {
    "terminal": 0,
    "timeout": 0
  },
  "http5xx": 0,
  "retries429": 0,
  "duplicateCount": 0,
  "duplicateAuditErrors": 0,
  "telemetryErrors": 0,
  "submitStartSpreadMs": 114,
  "submitMs": {
    "p50": 879,
    "p95": 1100.5
  },
  "endToEndMs": {
    "p50": 325196.5,
    "p95": 600092.5
  },
  "queueDrainMs": 628909,
  "modelSubmissions": 80,
  "modelCalls": 80,
  "actualModelCostUsd": 0.0433824,
  "thresholdsPassed": true
}
```
