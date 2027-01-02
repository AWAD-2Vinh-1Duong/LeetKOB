# Observability API contract

Read-only operational view of the grading pipeline: structured logs, traces and the
dashboard with the SLO and its alert. Any HTTP error is RFC 9457 problem details
(`type`, `title`, `status`, `detail`, `instance`).

## Access

- `GET /observability/logs`, `GET /observability/submissions/{submissionId}/trace` and
  `GET /observability/overview` require a bearer token (401 `unauthenticated` when missing
  or invalid).
- Only the read-only `observer` role and `admin` may call them; everyone else gets
  403 `observer-only` (`https://leettkob.dev/problems/observer-only`).
- All three endpoints are read-only: no request body, no `Idempotency-Key`.

## Structured logs

Every log row is one JSON object with `level`, `time`, `service`, `id`/`submissionId`,
`requestId` and `traceId`. The API logs each HTTP request (`event: "http.request"`) and the
submission acceptance (`event: "submission.queued"`); the worker logs queue/dequeue
(`event: "worker.job.started"`), sandbox (`event: "sandbox.test"`,
`event: "judge.sandbox"`), hard rules (`event: "judge.hard-rules"`), model calls
(`event: "model.call"`), skipped model calls (`event: "model.skipped"`), saved verdicts
(`event: "verdicts.saved"`), failures (`event: "judge.error"`) and alert fires
(`event: "alert.fired"`).

The recorder never stores the model API key, `JWT_SECRET`, a password or authorization
header, an email address, a student name/MSSV, the submitted source or the model prompt.
Those field names are dropped and email-shaped values are redacted before the row is
written; strings are truncated to 300 characters.

### `GET /observability/logs`

Query parameters (all optional; at least one id is not required, the latest logs are
returned when the filter is empty):

| Parameter      | Type                                   | Notes                                                             |
| -------------- | -------------------------------------- | ----------------------------------------------------------------- |
| `submissionId` | string                                 | Exact match; every log line of one submission is found by this id |
| `requestId`    | string                                 | Exact match, the `x-request-id` of the HTTP request               |
| `traceId`      | string                                 | 32 lowercase hex characters of the W3C trace id                   |
| `level`        | `debug` \| `info` \| `warn` \| `error` | Exact match                                                       |
| `limit`        | integer 1..200                         | Default 100                                                       |

`200 OK`:

```json
{
  "items": [
    {
      "id": "1",
      "time": "2026-12-22T10:00:00.123Z",
      "level": "info",
      "service": "api",
      "event": "http.request",
      "message": "POST /labs/lab-1/submissions 202",
      "submissionId": "8f0c...",
      "requestId": "b5c1...",
      "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
      "fields": {
        "method": "POST",
        "path": "/labs/lab-1/submissions",
        "status": 202,
        "durationMs": 12
      }
    }
  ]
}
```

Invalid query values give 400 `validation-error`.

## Trace

### `GET /observability/submissions/{submissionId}/trace`

`200 OK` returns the spans sharing the submission's trace, ordered by `startedAt`:

```json
{
  "submissionId": "8f0c...",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "startedAt": "2026-12-22T10:00:00.100Z",
  "durationMs": 1840,
  "spans": [
    {
      "id": "a1b2c3d4e5f60718",
      "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
      "parentSpanId": null,
      "name": "http.request",
      "service": "api",
      "submissionId": "8f0c...",
      "requestId": "b5c1...",
      "startedAt": "2026-12-22T10:00:00.100Z",
      "endedAt": "2026-12-22T10:00:00.112Z",
      "durationMs": 12,
      "status": "ok",
      "attributes": {
        "method": "POST",
        "path": "/labs/lab-1/submissions",
        "status": 202
      }
    }
  ]
}
```

Span names crossing the queue:

- `http.request` (api): the acceptance request, root span.
- `queue.enqueue` (api): child of `http.request`; inserts the job with `request_id` and
  `traceparent` into `judge_jobs`.
- `judge.total` (worker): child of `http.request`, starts at job creation so the queue wait
  is visible; ends when the job completes (`status: "ok"` or `"error"`).
- `queue.claim` (worker): `claimNext` (FOR UPDATE SKIP LOCKED).
- `judge.sandbox` (worker): lab tests in the Docker sandbox, `attributes.accepted`.
- `judge.hard-rules` (worker): hard-rule decision, `attributes.hardDecided`.
- `model.call` (worker): semantic model call, with `attributes`: `model`, `outcome`
  (`ok`, `schema`, `timeout`, `model-error`), `inputTokens`, `outputTokens`, `costUsd`,
  `latencyMs`, `labId`.
- `judge.save` (worker): verdicts persisted, with `attributes`: `verdicts`, `unsure`,
  `passed`, `violations`.

When the submission has no spans the response is `200` with `traceId: null`,
`startedAt: null`, empty `spans` and `durationMs: 0`. If a submission has spans from
more than one judging trace (a pre-migration retry), the latest is returned. Later requests
about the submission, such as an appeal, have their own traces and are found in the logs.

## Dashboard, SLO and alert

### `GET /observability/overview`

`200 OK`:

```json
{
  "generatedAt": "2026-12-22T10:00:00.000Z",
  "windows": { "requestsMinutes": 15, "historyHours": 24 },
  "requests": {
    "total": 42,
    "perMinute": 2.8,
    "clientErrors": 1,
    "serverErrors": 0
  },
  "queue": { "depth": 0, "oldestAgeSeconds": 0 },
  "judge": { "count": 40, "p50Seconds": 1.8, "p95Seconds": 4.2 },
  "model": {
    "count": 34,
    "errors": 0,
    "timeouts": 0,
    "p50Seconds": 3.4,
    "p95Seconds": 4.1
  },
  "unsure": { "total": 80, "unsure": 0, "share": 0 },
  "spend": {
    "totalUsd": 0.0123,
    "maxLabUsd": 0.0123,
    "capPerLabUsd": 1,
    "overCap": false
  },
  "slo": {
    "id": "judge-within-60s",
    "description": "95% of submissions receive a final judge result within 60 seconds of acceptance.",
    "target": 0.95,
    "thresholdSeconds": 60,
    "samples": 40,
    "withinThreshold": 40,
    "attainment": 1,
    "met": true
  },
  "alert": {
    "rule": "judge-slo-breach",
    "description": "Fires when judge p95 latency or the oldest queued job age exceeds the SLO threshold.",
    "thresholdSeconds": 60,
    "comparison": ">",
    "breached": false,
    "lastFiredAt": "2026-12-22T09:10:00.000Z",
    "history": [
      {
        "id": "1",
        "rule": "judge-slo-breach",
        "firedAt": "2026-12-22T09:10:00.000Z",
        "value": 74.5,
        "threshold": 60,
        "message": "SLO alert: judge p95 74.5s and oldest queued job 62.0s exceed 60s."
      }
    ]
  }
}
```

- Requests cover the last 15 minutes; judge, model calls, unsure share and spend cover
  the last 24 hours. Spend is the recorded `llm_call_logs`-derived model cost on
  `model.call` spans; `capPerLabUsd` is `LLM_COST_CAP_PER_LAB_USD` (null when unset).
- An empty history gives `null` for percentiles/attainment/share and `met: null`.
- **SLO**: 95% of submissions get a final judge result within `thresholdSeconds` of
  acceptance (default 60, `OBS_SLO_THRESHOLD_SECONDS`). A submission's judge time is the
  duration of its `judge.total` span. A `judge.total` span with `status: "error"` (a
  failed job that delivered no result) counts as a submission that did not meet the SLO
  and is excluded from the `judge` p50/p95 latency percentiles; `slo.samples` counts every
  `judge.total` span and `slo.withinThreshold` counts only successful spans within the
  threshold.
- **Alert rule `judge-slo-breach`**: the API evaluates the rule on a 5-second timer,
  whether or not the worker is running or a job just finished, so a dead or busy worker
  still fires the queue-age alert. Each check compares
  `max(p95 judge time over the last 15 minutes, oldest queued job age)` (p95 over
  successful `judge.total` spans) with the SLO threshold. When it is greater and no alert
  for the rule fired in the last 60 seconds, it inserts one row in `obs_alerts` and one
  `error` log row (`service: "api"`, `event: "alert.fired"`, same timestamp) in
  `obs_logs`. That history is the proof the alert fired; the `history` array is newest
  first (max 20).

## Model failure alert

`GET /observability/overview` adds `modelAlert` alongside the existing SLO
`alert`. The API evaluates both rules every five seconds with independent
60-second cooldowns. Each history contains the newest 20 firings of that rule
only. Each firing creates an `obs_alerts` row and an `alert.fired` log.

```json
{
  "rule": "model-failure-rate",
  "windowMinutes": 15,
  "threshold": 0.2,
  "calls": 4,
  "failures": 1,
  "rate": 0.25,
  "breached": true,
  "lastFiredAt": null,
  "history": []
}
```

Count `model.call` spans starting in the window. The numerator counts
`model-error`, `timeout` and `schema` outcomes. Skipped calls generate no span.
With zero calls the rate is null and the alert is inactive. Fire when the
unrounded rate strictly exceeds `OBS_MODEL_FAILURE_THRESHOLD` (fraction in
[0, 1], default 0.2). `OBS_MODEL_WINDOW_MINUTES` defaults to 15 and accepts
whole minutes from 1 to 1440. Stored values and thresholds are fractions.

## Operator probe

Run `node backend/src/probe-model.js` after deploying or upgrading 9router.
Using the worker's model settings, verify the configured ID in `GET /models`
and make one short `POST /chat/completions` request under the configured
`LLM_TIMEOUT_MS` (default 60 seconds). Require JSON content exactly matching
`{"ok":true}`. Missing configuration, unavailable model, HTTP error, timeout,
error payload or malformed reply must exit nonzero. Print only a fixed status
and stage, never the response body, headers or credentials.
