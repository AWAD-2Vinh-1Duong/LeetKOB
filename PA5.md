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

- **Public Deployment URL (HTTPS):** `https://172.198.70.170.sslip.io`
- **Version Endpoint:** `https://172.198.70.170.sslip.io/version` — trả JSON `{ commit, version, tag }` (ba chuỗi): `commit` là short SHA của commit đang chạy, trùng với tag `pa5`: `<commit-sha-cua-tag-pa5>`; `version` lấy từ `backend/package.json`; `tag` là git tag lúc build (`pa5`). Footer trên Web UI (`AppShell`) hiển thị 7 ký tự đầu của `APP_COMMIT_SHA` (build-time `VITE_APP_COMMIT_SHA`). Contract: [`docs/contract/version.md`](docs/contract/version.md).
- **Access Credentials:** Xem file `ACCESS.md` đi kèm trong file `.zip` nộp trên Classroom _(đã thêm vào `.gitignore`, tuyệt đối không commit lên Git)_. Bao gồm: tài khoản mọi role (Admin, TA 1, TA 2, Student 1, Student 2) và quyền **read-only** vào Observability dashboard.

### How to Deploy

- **Hạ tầng:** Azure VM chạy Docker Compose (`postgres`, `migrate`, `api`, `worker`, `caddy` + frontend build, `9router`). Thư mục dự án trên VM: `~/LeetKOB`.
- **Nơi lưu cấu hình từng môi trường:**
  - Local dev: `.env` ở thư mục gốc repo (sao chép từ `.env.example`, không commit). Muốn `/version`/footer hiện SHA khi dev local thì đặt `APP_COMMIT_SHA=$(git rev-parse --short HEAD)` khi chạy backend và `VITE_APP_COMMIT_SHA=$(git rev-parse --short HEAD)` khi chạy frontend (mặc định là `dev`).
  - Production (Azure VM): `~/LeetKOB/.env` (chỉ nơi lưu, **không** ghi giá trị secret vào tài liệu/repo). `APP_COMMIT_SHA`, `APP_VERSION` (tùy chọn), `APP_TAG` không nằm trong `.env` mà truyền từ shell vào build args + runtime env của `api`/`worker` qua `docker compose` (và build arg `APP_COMMIT_SHA` cho Caddy/frontend).
  - CI (`eval-gate`): GitHub Actions repository secrets `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`, `LLM_INPUT_USD_PER_MTOK`, `LLM_OUTPUT_USD_PER_MTOK`.
- **Lệnh triển khai (một lệnh, chạy trên VM):**
  ```bash
  cd ~/LeetKOB
  git fetch --tags
  git checkout pa5
  APP_COMMIT_SHA=$(git rev-parse --short HEAD) \
  APP_TAG=$(git describe --tags --exact-match 2>/dev/null || true) \
  docker compose up -d --build
  ```
  `docker compose up` tự chạy service `migrate` (migration mới) trước khi bật `api`/`worker`, rồi build lại API/worker/Caddy với đúng `APP_COMMIT_SHA`/`APP_TAG`.
  - Kiểm tra sau khi deploy: `curl -sS https://172.198.70.170.sslip.io/version` phải trả `commit` khớp `git rev-parse --short pa5`, `tag` là `"pa5"`; footer Web UI hiển thị cùng commit.
  - Nếu database mới tinh (chưa seed tài khoản): `docker compose run --rm api node scripts/seed-pa3.js` (tạo các tài khoản thử, gồm `observer@leettkob.dev`).

### How to Rollback

```bash
cd ~/LeetKOB
# 1. Chuyển về tag/commit ổn định trước đó (ví dụ pa4 hoặc tag bản trước)
git fetch --tags
git checkout <previous-tag-or-sha>
# 2. Build lại và khởi động các service với đúng SHA cũ
APP_COMMIT_SHA=$(git rev-parse --short HEAD) \
APP_TAG=$(git describe --tags --exact-match 2>/dev/null || true) \
docker compose up -d --build
# 3. Xác minh lại phiên bản đang chạy
curl -sS https://172.198.70.170.sslip.io/version
```

- Nếu bản mới có migration cần lùi (schema không tương thích ngược): dừng `api`/`worker`, lùi đúng số migration mới (mỗi lệnh lùi 1 bước), rồi rollback code như trên và `docker compose up -d --build`:
  ```bash
  docker compose stop api worker
  docker compose run --rm migrate /app/node_modules/.bin/node-pg-migrate down
  ```

---

## 2. CI Trigger & Branch Protection Evidence (Khắc phục từ PA#4)

- **CI Workflow (`pull_request.branches: [main, dev]`):**
  - Commit thêm `dev` vào trigger CI: [`48b2ab1`](https://github.com/AWAD-2Vinh-1Duong/LeetKOB/commit/48b2ab1)
  - Dòng trigger tại tag `pa5`: `https://github.com/AWAD-2Vinh-1Duong/LeetKOB/blob/pa5/.github/workflows/ci.yml` _(chờ T17 gắn tag)_
- **Branch Protection Settings (cả `main` và `dev` đều bắt buộc `quality` và `eval-gate`):**
  - JSON export `main`: [`docs/tasks/PA5/submission/assets/branch-protection-main.json`](docs/tasks/PA5/submission/assets/branch-protection-main.json)
  - JSON export `dev`: [`docs/tasks/PA5/submission/assets/branch-protection-dev.json`](docs/tasks/PA5/submission/assets/branch-protection-dev.json)
  - Ảnh chụp cấu hình 2 nhánh: [`docs/tasks/PA5/submission/assets/two-branch-protection-rules.png`](docs/tasks/PA5/submission/assets/two-branch-protection-rules.png)
- **Bằng chứng PR vào `dev` có chạy `eval-gate`:**
  - Pull Request: [`#55`](https://github.com/AWAD-2Vinh-1Duong/LeetKOB/pull/55) (merge `fix/llm-model-deepseek-go` vào `dev`)
  - GitHub Actions Run: [`50514297223`](https://github.com/AWAD-2Vinh-1Duong/LeetKOB/actions/runs/50514297223) — `quality`, `sandbox`, `eval-gate` đều xanh

---

## 3. Publishing, Appeals & Real-time Results

- **Luồng 6 bước end-to-end:** Tạo lab → Nộp bài C++ (trạng thái tự cập nhật qua **SSE** không cần reload) → TA duyệt & Publish → Sinh viên xem điểm → Sinh viên gửi khiếu nại (Appeal) → TA từ chối hoặc chấp nhận kèm lý do (lưu _ai duyệt, khi nào, lý do_). Khiếu nại đã quyết định **không mở lại** (FAQ-14); nếu bác nhầm, TA sửa điểm kèm lý do ở trang **Marks and appeals**.
- **Lưu ý khi tạo lab để chấm thử:** chỉ Publish được **sau khi hết hạn nộp** (FAQ-12), nên hãy đặt deadline cách hiện tại vài phút. Publish sớm nhận `409 lab-still-open`.
- **Real-time updates:**
  - Endpoint SSE: `GET /submissions/:id/events` (qua Caddy với `flush_interval -1`), contract [`labs-and-submission-status.md`](docs/contract/labs-and-submission-status.md) mục 4.
  - Frontend: `frontend/src/features/submissions/hooks/use-live-submission.js`.
- **Appeals Contract & Implementation:**
  - Contract: [`docs/contract/appeals.md`](docs/contract/appeals.md). Khiếu nại trước Publish → `409 lab-not-published`; khiếu nại bài của sinh viên khác → `404 submission-not-found`; khiếu nại lần hai → `409 appeal-exists`; quá 7 ngày → `409 appeal-window-closed`.
  - Backend: `backend/src/modules/appeals/` · Frontend: `frontend/src/features/appeals/` · Test: `backend/tests/appeals/`.
  - Sửa điểm sau Publish: `POST /labs/:labId/results/:submissionId/corrections`, mọi thay đổi điểm ghi vào bảng `mark_changes`.
- **Product Owners' FAQ đã dựa vào:**
  - **FAQ-02**: bài nộp cuối cùng trước hạn là bài được tính điểm.
  - **FAQ-04**: bài không Accepted được 0 điểm; TA có thể sửa điểm kèm lý do.
  - **FAQ-08**: ẩn kết quả trước Publish; ẩn `unsure`, mẫu 10% pass và đề xuất TA đã bác sau Publish; sinh viên chỉ thấy khoản trừ đã xác nhận.
  - **FAQ-11**: điểm `max(0, 10 - tổng mức trừ)`, mỗi ràng buộc chỉ trừ một lần.
  - **FAQ-12**: Publish khi hết hạn nộp và queue sạch, idempotent, không huỷ công bố; TA vẫn tự sửa điểm từng bài sau Publish kèm lý do.
  - **FAQ-13**: khiếu nại từng khoản trừ trong 7 ngày kể từ `published_at`, bắt buộc lý do cho cả chấp nhận và từ chối.
  - **FAQ-14**: mỗi khoản trừ chỉ khiếu nại một lần (`UNIQUE (verdict_id)`), không mở lại sau khi bị bác trên luồng sinh viên.

---

## 4. Observability: Logs, Metrics, Traces, SLO & Alert

- **Công cụ sử dụng:** observability tự dựng trong app (phương án C chốt ở T02 sau khi Azure Monitor không cấp được quyền read-only cho guest ngoài tenant VNU-HCMUS — xem `docs/tasks/PA5/context/context-22-12.md`): PostgreSQL `obs_logs` / `obs_spans` / `obs_alerts` + trang `/observability`.
- **Dashboard Link (read-only credentials trong `ACCESS.md`):** `https://172.198.70.170.sslip.io/observability` — đăng nhập bằng tài khoản role `observer` (`observer@leettkob.dev`, mật khẩu trong `ACCESS.md`); contract [`docs/contract/observability.md`](docs/contract/observability.md).
- **Structured Logs & Correlation:**
  - Mỗi dòng log (`obs_logs` + `pino` JSON) có `level`, `time`, `service` (`api`/`worker`), `event`, `message`, `submissionId`, `requestId`, `traceId`, `fields`.
  - `request-context` sinh `x-request-id` + `traceparent` W3C; API lưu `request_id` và `traceparent` vào bảng `judge_jobs`; `worker.js` đọc ra, tạo child logger và ghi span/log cho từng bước.
  - Guardrail: recorder bỏ field `apiKey`/`secret`/`password`/`authorization`/`prompt`/`source`/`email`/`studentName`/`mssv`, che email trong chuỗi, cắt 300 ký tự; test trong `backend/tests/observability/` xác nhận không lọt API key, `JWT_SECRET`, tên/MSSV, email, source hay prompt vào log/trace.
- **Distributed Tracing:** Một trace id xuyên suốt các span: `http.request` (api) → `queue.enqueue` (api) → `judge.total` (worker, cùng trace vì `traceparent` nằm trong `judge_jobs`) → `queue.claim`, `judge.sandbox`, `judge.hard-rules`, `model.call` (attributes: `model`, `outcome`, `inputTokens`, `outputTokens`, `costUsd`, `latencyMs`, `labId`), `judge.save` (verdicts/unsure). Xem tại `/observability?submissionId=<id>`.
- **Lưu ý vận hành:** cần chạy migration mới (`1796300000000_observability.sql`) và seed lại để có tài khoản `observer`; API kiểm tra alert mỗi 5 giây (cooldown 60 giây) độc lập với worker, nên worker chết hoặc đang bận vẫn kêu khi job queued quá tuổi.
- **Các chỉ số trên Dashboard:**
  - Request rate & error rate (`4xx`/`5xx`)
  - Queue depth & tuổi job cũ nhất (`oldest queued job age`)
  - Judge time (`p50` / `p95`)
  - Model calls: count, latency, errors, timeouts
  - Tỷ lệ `unsure` & chi phí model so với cap
- **SLO Definition:**
  - **SLO `judge-within-60s`**: 95% bài nộp nhận kết quả chấm cuối cùng trong vòng **≤ 60 giây** kể từ lúc nhận HTTP 202 (đo bằng span `judge.total`: từ lúc enqueue đến lúc lưu verdict; span `judge.total` có `status: error` coi như không đạt SLO và không tính vào p50/p95; ngưỡng đổi được bằng `OBS_SLO_THRESHOLD_SECONDS`).
- **Alert Rule & Bằng chứng đã kích hoạt:**
  - Ngưỡng Alert: rule **`judge-slo-breach`** — API kiểm tra mỗi 5 giây; firing khi `max(p95 judge time 15 phút gần nhất, tuổi job queued cũ nhất) > 60 giây` (cooldown 60 giây; ghi 1 dòng `obs_alerts` + 1 log `error` service `api` event `alert.fired` cùng timestamp, hiển thị trong mục Alert của `/observability`).
  - Lần kích hoạt thực tế: **chờ T14 (load test 80 bài của Dương)** — điền thời điểm `YYYY-MM-DD HH:MM +07:00` và ảnh/log `alert.fired` khớp thời điểm sau khi chạy load test; chưa bịa số.

---

## 5. Load Test (80 Concurrent Submissions)

- **Thư mục & công cụ:** `load/` (dùng **`k6`** đóng gói trong `load/Dockerfile`, 80 tài khoản sinh viên khác nhau nộp cùng 1 lab trong ≤ 10 giây, giữ nguyên toàn bộ 9 chuẩn sandbox `M1`–`M9`).
- **Lệnh build & chạy lại cho giảng viên (timeout ≤ 15 phút):**
  ```bash
  docker build -t leetkob-load load/
  docker run --rm -e BASE_URL=https://172.198.70.170.sslip.io -e LAB_ID=<lab-id> leetkob-load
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

- **Báo cáo sự cố:** [`docs/postmortem/2026-12-02-9router-model-id-change.md`](docs/postmortem/2026-12-02-9router-model-id-change.md)
- **Tóm tắt:** 9router 0.5.123 đổi model id Gemini 3.8 Flash (`ag/gemini-3.8-flash` → `ag/gemini-3.8-flash-tiered`) nhưng id cũ vẫn hiện trong danh sách; mọi call dùng id cũ bị Google trả 404 trong ~23 phút, guardrail chuyển thành `unsure` (không sai điểm). Fix `e093984` + dev-run `336db2a`; đủ 7 mục kèm timeline có bằng chứng, follow-up đã xong và kế hoạch cải thiện phát hiện.

---

## 7. Walkthrough Video (≤ 10 phút)

- **Link video (quay 1 mạch không cắt sau khi gắn tag `pa5`):** `<link-video-unlisted-hoac-drive>`
- **Nội dung:** Thực hiện đủ 6 bước end-to-end trên public HTTPS URL `https://172.198.70.170.sslip.io` (tạo lab → nộp bài & thấy SSE tự cập nhật → TA duyệt & Publish → xem điểm → gửi appeal → từ chối/chấp nhận).
