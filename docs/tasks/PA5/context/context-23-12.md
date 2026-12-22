# Context PA#5 — 23/12/2026 (Thế Vinh)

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
