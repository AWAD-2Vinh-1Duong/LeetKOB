# Context PA#5 — 22/12/2026 (Thế Vinh)

## T02 — Quyết định observability: tự dựng trong app (phương án C)

- Đã kiểm tra Azure bằng Azure Portal trên subscription **Azure for Students** (`Owner`,
  region `IndiaSouthCentral`, resource group `advanced-web`): tạo được Application
  Insights `leetkob-ai` + Log Analytics workspace, nhưng **không mời được guest** vào
  tenant VNU-HCMUS (`User invitation failed — Insufficient privileges to complete the
operation`). Không cấp được quyền read-only đúng nghĩa cho giảng viên nên phương án
  Azure Monitor (A) bị loại; đã xoá `leetkob-ai` và workspace mặc định.
- **Chốt phương án C — observability tự dựng trong app**, rubric cho phép "pages you
  built":
  - log JSON có cấu trúc lưu PostgreSQL (`obs_logs`: `time`, `level`, `service`, `event`,
    `message`, `submission_id`, `request_id`, `trace_id`, `fields`);
  - trace span lưu PostgreSQL (`obs_spans`) với `traceparent` W3C truyền qua
    `judge_jobs.request_id` / `judge_jobs.traceparent` từ API sang worker;
  - dashboard + SLO + lịch sử alert (`obs_alerts`) trong trang `/observability`;
  - vai trò read-only mới `observer` (chỉ gọi được 3 endpoint GET `/observability/*`),
    không submit/tạo lab được; seed thêm tài khoản `observer@leettkob.dev` /
    `ObserverTest#2026` trong `backend/scripts/seed-pa3.js`.
- Contract: `docs/contract/observability.md` (commit `1ccce68`).

## T10–T12 — In-app observability (logs, traces, dashboard, SLO & alert)

- **Commit:** `798d22d` (backend, migration, tests, seed, env) và `11674fa` (frontend).
- **Migration:** `backend/migrations/1796300000000_observability.sql`
  - thêm `observer` vào check constraint `users.role`;
  - thêm `judge_jobs.request_id`, `judge_jobs.traceparent`;
  - tạo `obs_logs`, `obs_spans`, `obs_alerts` + index.
- **Log correlation:**
  - `request-context.middleware.js` sinh/truyền `requestId`, `traceId`, `spanId`,
    `traceparent` (W3C) từ header hoặc tạo mới; `request-logging.middleware.js` ghi 1 log
    `http.request` và 1 span gốc `http.request` mỗi request (bỏ qua `/observability/*`
    để dashboard không tự nuôi chính nó).
  - `SubmissionController`/`SubmissionService` truyền `requestId`/`traceparent` vào
    `judgeJobsRepository.enqueue(...)`, ghi span `queue.enqueue` và log
    `submission.queued`.
  - `JudgeWorkerService` đọc `requestId`/`traceparent` của job, tạo child logger và ghi
    span/log cho `queue.claim`, `judge.total`, `judge.sandbox`, `sandbox.test`,
    `judge.hard-rules`, `model.call` (model, outcome, inputTokens, outputTokens, costUsd,
    latencyMs, labId), `model.skipped`, `judge.save`, `worker.job.started`,
    `verdicts.saved`, `judge.error`.
  - Guardrail chống lộ dữ liệu: `log-redaction.js` bỏ các field `apiKey/secret/password/
authorization/prompt/source/email/studentName/mssv...`, che email trong chuỗi, cắt
    chuỗi 300 ký tự. Có test guardrail trong `backend/tests/observability/`.
- **Read-only API** (chỉ `observer` và `admin`, slug mới `observer-only`):
  - `GET /observability/logs?submissionId=&requestId=&traceId=&level=&limit=`
  - `GET /observability/submissions/:submissionId/trace`
  - `GET /observability/overview`
- **SLO & alert:**
  - SLO `judge-within-60s`: 95% bài nộp có kết quả chấm cuối trong ≤ 60 giây kể từ lúc
    nhận HTTP 202 (đo bằng span `judge.total`; đổi ngưỡng bằng
    `OBS_SLO_THRESHOLD_SECONDS`, mặc định 60).
  - Alert `judge-slo-breach`: worker kiểm tra mỗi job (throttle 5 giây); nếu
    `max(p95 judge time 15 phút gần nhất, tuổi job queued cũ nhất) > ngưỡng` và chưa có
    alert trong 60 giây thì ghi 1 dòng `obs_alerts` + 1 log `error` event `alert.fired`
    **cùng timestamp**; lịch sử hiện trong `/observability`.
  - `server.js`/`worker.js` đọc `OBS_SLO_THRESHOLD_SECONDS`;
    `getOverview()` hiển thị spend thực từ span `model.call` (costUsd) và cap
    `LLM_COST_CAP_PER_LAB_USD`.
- **Frontend:** `frontend/src/features/observability/` (`api/`, `lib/` + test, `pages/
ObservabilityPage.jsx`, `components/`); route lazy `/observability` cho
  `observer`/`admin`; nav link trên `AppShell`; observer đăng nhập được chuyển thẳng vào
  `/observability`; `ROLE_LABEL` và session nhận role `observer`.
- **Kiểm chứng:**
  - `npm run check`: lint, format, typecheck, **283 test backend** + **37 test frontend**
    pass.
  - Chạy toàn bộ backend test với PostgreSQL 16 tạm (`postgres:16-alpine`, đã dừng):
    migration lên sạch, **311/311 test pass** (gồm `observability-postgres.test.js` và
    các test postgres cũ).
  - `npm run build -w frontend` **không chạy được trong thư mục có ký tự `#`**
    (`/home/zinn/zinn/web/PA#2/...`): lỗi Vite/PostCSS có sẵn từ trước (`ENOENT
'/home/zinn/zinn/web/PA'`), không phải lỗi code. Đã copy repo sang
    `/tmp/opencode/leetkob-build-check` (đường dẫn không có `#`, symlink `node_modules`)
    và build thành công: `ObservabilityPage-*.js` 17.41 kB, bundle chính 431.44 kB; lưu
    ý font URL trong bản copy trỏ theo symlink nên build thật cần chạy ở đường dẫn sạch
    (CI/VM).
- **Việc người làm trên VPS (Tier 3, chưa chạy):**
  ```bash
  cd ~/LeetKOB && git pull origin dev && docker compose up -d --build
  docker compose run --rm api node scripts/seed-pa3.js   # tạo observer@leettkob.dev
  ```
  Sau đó mở `https://172.198.70.170.sslip.io/observability` bằng
  `observer@leettkob.dev` / `ObserverTest#2026` (đưa vào `ACCESS.md`, không commit).
- **Bằng chứng alert firing thật (T12/T14) CHƯA CÓ** — phải chạy load test 80 bài của
  Dương (T13/T14) để alert `judge-slo-breach` tự firing (hoặc hạ tạm
  `OBS_SLO_THRESHOLD_SECONDS`), rồi chụp ảnh lịch sử alert + log `alert.fired` khớp thời
  điểm. Đây là phần bị chặn bởi T13/T14.

## T15 — Incident post-mortem

- Tạo `docs/postmortem/2026-12-02-9router-model-id-change.md` đủ 7 mục (Summary, Impact,
  Timeline, Detection, Root cause, Fix, Follow-up); timeline dẫn commit `40a0290`,
  `21067a3`, `6202a88`, `9c6920e`, `e093984`, `336db2a`, `17c2963`, PR #34/#37/#38/#39/#55,
  `docs/tasks/PA4/context/context-02-12.md` §7–8 và `AI-LOG.md` 02/12.
- Follow-up có mục đã xong (`e093984`, `336db2a`, `eval-gate`, observability logs/traces)
  và mục cải thiện phát hiện (dashboard model errors/timeouts + trace; đề xuất alert
  riêng cho model error/timeout + probe reply-shape khi deploy).

## T16 — Tài liệu (làm phần không bị chặn)

- Cập nhật `PA5.md`: URL public thật `https://172.198.70.170.sslip.io`; mục 2 điền link
  commit CI `48b2ab1`, tên file bằng chứng branch protection, PR #55 và Actions run
  `50514297223`; mục 3 điền FAQ-08/11/12/13/14 từ T03; mục 4 điền observability in-app,
  dashboard `/observability`, SLO + alert rule (ghi rõ bằng chứng firing thật đang chờ
  T14); mục 6 điền tóm tắt post-mortem.
- **Còn bị chặn (không tự bịa):**
  - T04/T05 (`GET /version`, footer SHA, deploy/rollback đầy đủ, env path trên VM) —
    Dương.
  - T08/T09 (Appeals UI/API/SSE, `docs/contract/appeals.md`, `frontend/src/features/
appeals/`, `GET /submissions/:id/events`) — Quang Vinh.
  - T13/T14 (`load/`, `load/RESULT.md`, ảnh dashboard lúc load, commit tối ưu, bằng chứng
    alert firing) — Dương; từ đó mới có số liệu chi phí 1 lab thực từ metrics cho
    `AI-LOG.md`.
  - T17 (tag `pa5`, deploy đúng commit, video walkthrough) — Dương.
  - T18 (`ACCESS.md` + đóng zip) — Dương.
- `AI-LOG.md`: thêm entry nháp 2026-12-22 ở đầu file (Changed/Rejected để trống cho người
  viết; chi phí 1 lab thực chờ đo sau T14).
- Checklist: tick T02, T10, T11, T15; T12 ghi chú code xong chờ T14 để alert firing;
  T16 để mở.

## Rà soát lại code (22/12)

- `OBS_SLO_THRESHOLD_SECONDS` được đưa vào `loadConfig`, mặc định 60, chặn giá trị
  không phải số dương (tránh NaN làm alert không bao giờ firing) + test trong
  `backend/tests/config.test.js`; `.env.example` để trống theo convention.
- `x-request-id` dài hơn 255 ký tự được cắt còn 255 ở `request-context` để không làm
  lỗi `INSERT judge_jobs.request_id` (trước đó có thể 500 và kẹt submission) + test.
- `getTrace` chọn trace mới nhất khi submission có nhiều trace (retry trước migration)
  - test; contract ghi rõ `startedAt: null` cho trace rỗng.
- Ghi nhận giới hạn: cooldown alert kiểm tra `lastAlertByRule` rồi mới insert, nếu chạy
  nhiều worker replica có thể firing trùng trong cùng thời điểm (hiện deployment 1
  worker); chưa xử lý.
