k6 test
running (10m32.9s), 01/80 VUs, 79 complete and 0 interrupted iterations

burst [ 99% ] 80 VUs 10m28.9s/15m0s 79/80 iters, 1 per VU

{

"run": "load burst",

"accounts": 80,

"runId": "pa5-run2-1798021070",

"auditedAccounts": 80,

"judgedNotAccepted": 0,

"retries429": 0,

"accepted": 80,

"finalJudged": 80,

"failed": {

"terminal": 0,

"timeout": 0,

"http": {

"0": 0,

"400": 0,

"401": 0,

"403": 0,

"404": 0,

"409": 0,

"413": 0,

"422": 0,

"429": 0,

"500": 0,

"502": 0,

"503": 0,

"504": 0

}

},

"duplicateCount": 0,

"duplicateAuditErrors": 0,

"http5xx": 0,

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

"actualModelCostUsd": 0.04338240000000001,

"telemetryErrors": 0,

"note": "Model totals sum per-submission GET /observability/logs model.call fields.costUsd, including retries. Without observer credentials use that endpoint or the run-scoped SQL in load/README.md. Interrupted iterations or telemetry/audit errors mean the report is incomplete.",

"thresholdsPassed": true

}



running (10m33.0s), 00/80 VUs, 80 complete and 0 interrupted iterations

burst ✓ [ 100% ] 80 VUs 10m28.9s/15m0s 80/80 iters, 1 per VU