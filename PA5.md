# PA#5 — Final Build, Running and Observed

- **Team:** AWAD-2Vinh-1Duong
- **Members:**
  - `23120190` — Nguyễn Lê Thế Vinh
  - `23120202` — Phạm Quang Vinh
  - `23120242` — Nguyễn Văn Bình Dương
- **Repository:** https://github.com/AWAD-2Vinh-1Duong/LeetKOB
- **Submitted Tag:** `pa5` (commit: `<commit-sha-cua-tag-pa5>`)
- **Due Date:** Wednesday, December 23, 2026, 22:00
- **Marking Window:** Thursday, December 24 – Wednesday, December 30, 2026, 22:00

---

## 1. Public Deployment, Versioning & Rollback

- **Public Deployment URL (HTTPS):** `https://57.155.2.27.sslip.io`
- **Version Endpoint:** `https://57.155.2.27.sslip.io/version` (hoặc footer trên giao diện Web UI) — trả về commit SHA trùng khớp với tag `pa5`: `<commit-sha-cua-tag-pa5>`.
- **Access Credentials:** Xem file `ACCESS.md` đi kèm trong file `.zip` nộp trên Classroom _(đã thêm vào `.gitignore`, tuyệt đối không commit lên Git)_. Bao gồm: tài khoản mọi role (Admin, TA 1, TA 2, Student 1, Student 2) và quyền **read-only** vào Observability dashboard.

### How to Deploy

- **Hạ tầng:** Azure VM chạy Docker Compose (`postgres`, `migrate`, `api`, `worker`, `caddy` + frontend build, `9router`).
- **Nơi lưu cấu hình từng môi trường:**
  - Local dev: `.env` (sao chép từ `.env.example`).
  - Production (Azure VM): `<duong-dan-file-env-tren-vm>` (chỉ ghi đường dẫn, **không** ghi giá trị secret).
- **Lệnh triển khai:**
  ```bash
  git fetch --tags
  git checkout <tag-hoac-commit>
  APP_COMMIT_SHA=$(git rev-parse --short HEAD) docker compose up -d --build
  ```

### How to Rollback

```bash
# 1. Chuyển về tag/commit ổn định trước đó (ví dụ pa4 hoặc tag bản trước)
git checkout <previous-tag-or-sha>
# 2. Build và khởi động lại dịch vụ
APP_COMMIT_SHA=$(git rev-parse --short HEAD) docker compose up -d --build
# 3. Xác minh lại phiên bản đang chạy
curl -sS https://57.155.2.27.sslip.io/version
```

_(Ghi chú thêm nếu có rollback database migration: `<lenh-migrate-down-neu-can>`.)_

---

## 2. CI Trigger & Branch Protection Evidence (Khắc phục từ PA#4)

- **CI Workflow (`pull_request.branches: [main, dev]`):**
  - Commit thêm `dev` vào trigger CI: `<link-commit-sua-ci.yml>`
  - Dòng trigger tại tag `pa5`: `https://github.com/AWAD-2Vinh-1Duong/LeetKOB/blob/pa5/.github/workflows/ci.yml`
- **Branch Protection Settings (cả `main` và `dev` đều bắt buộc `quality` và `eval-gate`):**
  - JSON export `main`: [`docs/tasks/PA5/submission/assets/branch-protection-main.json`](docs/tasks/PA5/submission/assets/branch-protection-main.json)
  - JSON export `dev`: [`docs/tasks/PA5/submission/assets/branch-protection-dev.json`](docs/tasks/PA5/submission/assets/branch-protection-dev.json)
  - Ảnh chụp cấu hình 2 nhánh: [`docs/tasks/PA5/submission/assets/`](docs/tasks/PA5/submission/assets/) _(điền tên file `.png` chính xác)_
- **Bằng chứng PR vào `dev` có chạy `eval-gate`:**
  - Pull Request: `<link-pr-vao-dev>`
  - GitHub Actions Run: `<link-actions-run>`

---

## 3. Publishing, Appeals & Real-time Results

- **Luồng 6 bước end-to-end:** Tạo lab → Nộp bài C++ (trạng thái tự cập nhật qua **SSE** không cần reload) → TA duyệt & Publish → Sinh viên xem điểm → Sinh viên gửi khiếu nại (Appeal) → TA từ chối (kèm lý do) / mở lại & chấp nhận (cập nhật điểm và lưu vết _ai duyệt, khi nào, lý do_).
- **Real-time updates:**
  - Endpoint SSE: `GET /submissions/:id/events` (qua Caddy với `flush_interval -1`).
  - Frontend: `frontend/src/features/submissions/...`
- **Appeals Contract & Implementation:**
  - Contract: `docs/contract/appeals.md` (chặn `409` khi chưa Publish, chặn `403`/`404` khi khiếu nại bài sinh viên khác).
  - Backend: `backend/src/modules/appeals/` · Frontend: `frontend/src/features/appeals/`.
- **Product Owners' FAQ đã dựa vào:**
  - `<FAQ-XX>`: `<tóm tắt ngắn quy tắc liên quan đến Publishing/Appeals đã áp dụng — hoặc ghi rõ giả định nếu chờ xác nhận từ TA/PO>`.

---

## 4. Observability: Logs, Metrics, Traces, SLO & Alert

- **Công cụ sử dụng:** Azure Monitor / Log Analytics / Application Insights _(thay thế bằng công cụ thực tế nếu đổi phương án dự phòng ở T02)_.
- **Dashboard Link (read-only credentials trong `ACCESS.md`):** `<link-dashboard-azure-monitor>`
- **Structured Logs & Correlation:**
  - Dùng `pino` (JSON: `level`, `time`, `service`, `id`/`submissionId`, `requestId`).
  - Truyền `request_id` và `traceparent` qua bảng `judge_jobs` từ API sang `worker.js`.
  - Xác nhận **không** log API key, `JWT_SECRET`, hoặc thông tin định danh sinh viên (tên/MSSV) trong prompt log.
- **Distributed Tracing:** Span xuyên suốt từ HTTP request → queue `judge_jobs` → worker → sandbox → hard rules → model calls (ghi tên model, `input_tokens`, `output_tokens`, `cost_usd`, timeout/error) → save verdict.
- **Các chỉ số trên Dashboard:**
  - Request rate & error rate (`4xx`/`5xx`)
  - Queue depth & tuổi job cũ nhất (`oldest queued job age`)
  - Judge time (`p50` / `p95`)
  - Model calls: count, latency, errors, timeouts
  - Tỷ lệ `unsure` & chi phí model so với cap
- **SLO Definition:**
  - `<Ví dụ: 95% bài nộp hợp lệ có kết quả chấm cuối cùng trong vòng ≤ 60 giây kể từ lúc nhận HTTP 202.>`
- **Alert Rule & Bằng chứng đã kích hoạt:**
  - Ngưỡng Alert: `<dieu-kien-alert>`
  - Lần kích hoạt thực tế: `<thoi-diem-YYYY-MM-DD HH:MM +07:00>` — khớp với log: `<link-anh-hoac-log-alert-firing>`.

---

## 5. Load Test (80 Concurrent Submissions)

- **Thư mục & công cụ:** `load/` (dùng **`k6`** đóng gói trong `load/Dockerfile`, 80 tài khoản sinh viên khác nhau nộp cùng 1 lab trong ≤ 10 giây, giữ nguyên toàn bộ 9 chuẩn sandbox `M1`–`M9`).
- **Lệnh build & chạy lại cho giảng viên (timeout ≤ 15 phút):**
  ```bash
  docker build -t leetkob-load load/
  docker run --rm -e BASE_URL=https://57.155.2.27.sslip.io -e LAB_ID=<lab-id> leetkob-load
  ```
- **Báo cáo kết quả chi tiết:** [`load/RESULT.md`](load/RESULT.md)
- **Tóm tắt nhanh (đối chiếu từ `load/RESULT.md`):**
  - Accepted / Final judged / Failed: `<80 / 80 / 0>`
  - Duplicate verdicts: `<0>`
  - HTTP `5xx`: `<0>` (số lần retry `429`: `<n>`)
  - Judge time `p50` / `p95`: `<p50>s` / `<p95>s` · Queue drain time: `<drain>s`
  - Model calls / Chi phí thực tế từ metrics: `<n>` calls / `$<cost>`
  - **Nút thắt cổ chai đầu tiên & commit đã sửa:** `<mo-ta-bottleneck>` — commit `<sha>`.

---

## 6. Incident Post-mortem

- **Báo cáo sự cố:** [`docs/postmortem/2026-12-02-9router-model-id-change.md`](docs/postmortem/2026-12-02-9router-model-id-change.md) _(đổi tên file theo đúng ngày xảy ra thực tế)_
- **Tóm tắt:** Sự cố `9router 0.5.123` đổi model id (`ag/gemini-3.8-flash` → `ag/gemini-3.8-flash-tiered`) và trả HTTP `200` kèm thông báo lỗi thay vì HTTP lỗi. Đã đủ 7 mục: Summary, Impact, Timeline, Detection, Root cause, Fix và Follow-up.

---

## 7. Walkthrough Video (≤ 10 phút)

- **Link video (quay 1 mạch không cắt sau khi gắn tag `pa5`):** `<link-video-unlisted-hoac-drive>`
- **Nội dung:** Thực hiện đủ 6 bước end-to-end trên public HTTPS URL `https://57.155.2.27.sslip.io` (tạo lab → nộp bài & thấy SSE tự cập nhật → TA duyệt & Publish → xem điểm → gửi appeal → từ chối/chấp nhận).
