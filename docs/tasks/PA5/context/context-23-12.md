# Context PA#5 — 23/12/2026

## T05 — Deployment and rollback documentation

- Updated `PA5.md` section 1 with the provided public URL, `/api/version`, configuration/data paths (no secret values), deployment and compatible code rollback commands.
- Added a copy-pasteable Bash verification block with an EXIT trap that restores the original branch or detached commit, rebuilds, and verifies the original version after a rollback test.
- Documented additive PA5 migrations, backup with `pg_dump` before any schema down, and the current absence of a down script in `backend/package.json`.
- Marked T05 complete in the checklist and added T17 instructions to record `git rev-parse --short pa5` and check the endpoint/footer. Kept final SHA placeholders.
- Added the newest T05 entry to `AI-LOG.md`. No deployment, rollback, migration, commit or push was performed.
- Local validation passed: repository-wide `npm run format:check`, `git diff --check`, and `bash -n` on the rollback/restore verification block. VPS execution remains unverified.

## T05 — Tài liệu Deploy & Rollback; xử lý trùng T04 với Dương

- **Bối cảnh:** Thế Vinh làm T04 + T05 trên nhánh `feat/pa5-version` (PR #60), nhưng Dương
  cũng push T04 qua PR #61 (`db3ecc2`, `60ba8de` + `ea3f5a2`) và merge vào `dev`, gây
  conflict ở PR #60. Đã bỏ bản T04 trùng của Thế Vinh, đưa nhánh `feat/pa5-version` về
  `origin/dev` và giữ lại **chỉ T05** để tránh hai implementation `/version` song song.
- **T04 (của Dương, đã merge PR #61):** `GET /version` public trả `{ commit, version, tag }`
  qua `loadVersion` trong `backend/src/config.js` + route ở `app.js`; mặc định
  `dev` / version trong `backend/package.json` / `''`; build args
  `APP_COMMIT_SHA`/`APP_VERSION`/`APP_TAG` trong `docker-compose.yml` + runtime env cho
  `api`/`worker`; `frontend/Dockerfile` nhận `APP_COMMIT_SHA` → `VITE_APP_COMMIT_SHA`;
  footer `AppShell` hiện 7 ký tự đầu hoặc `dev`; contract `docs/contract/version.md` + test
  `backend/tests/version/version.test.js`.
- **T05 — `PA5.md` mục 1:** ghi rõ nơi lưu cấu hình (local `.env`, VM `~/LeetKOB/.env`,
  CI repository secrets), lệnh deploy một lệnh với `APP_COMMIT_SHA`/`APP_TAG` lấy từ git
  (và `APP_VERSION` mặc định từ package), lệnh rollback về tag/commit cũ, kiểm tra
  `/version` + footer sau deploy/rollback, seed tài khoản khi DB mới, và cách lùi migration
  bằng `docker compose run --rm migrate /app/node_modules/.bin/node-pg-migrate down`.
- **Checklist:** tick T04 (kèm kết quả PR #61) và T05; cập nhật ghi chú T16 (còn chờ
  T13/T14/T17/T18).
- **PR #59 (observability, đã merge `d0c0986`):** alert `judge-slo-breach` kiểm tra định kỳ
  mỗi 5 giây ở API (`startAlertMonitor`) thay vì chỉ khi worker xong job; span
  `judge.total` lỗi không tính đạt SLO và không lẫn vào p50/p95; test backend + Postgres
  16 tạm 385/385 pass.
- **Kiểm chứng T05:** `npm run check` xanh sau khi rebase lên `origin/dev`; `docker compose
config -q` hợp lệ. Không đổi code trong commit T05 này (chỉ tài liệu/context/AI-LOG).
- **Còn lại:** T13/T14 (`load/` k6 + seed 80 tài khoản, chạy load test, `load/RESULT.md`),
  T17 (tag `pa5`, deploy thật trên VM, video walkthrough), T18 (`ACCESS.md`, zip) — vẫn chờ
  Dương; T16 chờ các số liệu thực để chốt (chi phí 1 lab, bằng chứng `alert.fired`, SHA
  của tag `pa5`).

## Merge dev — Resolve T05 documentation conflicts

- Resolved conflicts in `PA5.md`, `AI-LOG.md`, this context file, and the checklist, preserving both authors’ histories.
- Kept `/api/version`, explicit configuration paths, safe code rollback and original-version restoration; integrated dev notes for CI/local configuration, `APP_TAG`, seed and guarded schema-down instructions.
- No deployment or database action was executed; merge commit remains for the user to create.
- Kept dev updates in PA5 sections 2–7, including the periodic API alert monitor. Validation: formatting, whitespace and restore-block Bash syntax passed; no conflict markers remain.

## T13 — Idempotent seed and k6 container

- Added `backend/scripts/seed-loadtest.js`: validated environment configuration, transaction/advisory lock, stable student IDs and email upserts, dedicated unpublished lab with future deadline and enrollment upserts. Schema lacks name/code/slug columns; names and LT codes are reported in the manifest, not added via migration.
- Added `load/submit-burst.js`, Dockerfile, C++ merge-sort fixture, README and `SMOKE.md`. Matched cpp-only submission validation, mandatory Idempotency-Key, paginated own submissions, judged/failed terminal statuses and observer log model-call/cost fields.
- k6 pre-logins N students, uses N VUs with one iteration each, stable per-run/account retry keys, bounded 429 retries, terminal polling, baseline-aware duplicate audits and failure thresholds. Per-run observer logs supply actual calls/cost, with SQL reconciliation documented.
- Built `leetkob-load:t13`; ran the default 80-account seed twice on temporary PostgreSQL 16: 80 users, 80 enrollments, one lab. Local Caddy HTTPS smoke with 3 accounts and MODEL_OFF=1 used the real unchanged sandbox: 3 Accepted/final judged, zero duplicates/5xx/audit/telemetry errors, 1 ms start spread, 4060 ms queue drain, zero model calls/cost. Commands and measured output: `load/SMOKE.md`.
- The existing local worker had MODEL_OFF disabled, so verification used an isolated temporary stack rather than changing it or calling its real model. Temporary containers/network were removed. No application/sandbox behavior changed; no deployment, commit or push.
- Final `npm run check` passed (lint, formatting, strict checkJs, 326 backend tests and 44 frontend tests); PostgreSQL integration modes were not enabled in that suite, while seed/schema verification and real sandbox smoke were run separately on temporary PostgreSQL 16. `git diff --check` passed.

## T14 — Public run results and screenshot evidence

- Created `load/RESULT.md` from operator-supplied Run #1/#2 summaries and inspected all nine Run #2 PNGs; copied them without alteration to descriptive names in `load/assets/` and linked each image.
- Preserved the missing-image failure, operator's image-build fix, successful 80/80 run, SQL duplicate check and exact measured cost. No deployment SHA/tag was recorded; report leaves that gap explicit.
- Corrected the queue interpretation: 62 is a later snapshot; earlier images show 77 and 67. Distinguished rolling/cumulative dashboard metrics from run-specific k6 numbers and persistent p95 alerts from queue-age alerts.
- Marked T14 complete in the checklist, kept the current Azure URL, and added the newest AI-LOG entry. No application/sandbox code or credentials were changed, no VPS actions executed, no commit/push.
- Validation: Prettier repository check and whitespace check passed; all nine image copies match source SHA-256 hashes, every copied image is embedded, relative report links resolve, and JSON excerpts parse. Only report/assets, checklist and task logs changed.

- Updated `PA5.md` section 5 with lecturer-facing links to the load package, README, measured results, screenshots and local smoke; corrected the API base/credential forwarding in the rerun command and replaced result placeholders with the documented Run #2 figures.
