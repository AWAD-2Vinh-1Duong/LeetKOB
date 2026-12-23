# PA#5 — Final Build, Running and Observed

- **Team:** AWAD-2Vinh-1Duong
- **Members:**
  - `23120190` — Nguyễn Lê Thế Vinh
  - `23120202` — Phạm Quang Vinh
  - `23120242` — Nguyễn Văn Bình Dương
- **Repository:** https://github.com/AWAD-2Vinh-1Duong/LeetKOB
- **Submitted Tag:** `pa5` (commit: `<commit-sha-cua-tag-pa5>`) _(Git tag release chưa được tạo/xác minh; xem trạng thái T17/T18 bên dưới.)_
- **Due Date:** Wednesday, December 23, 2026, 22:00
- **Marking Window:** Thursday, December 24 – Wednesday, December 30, 2026, 22:00

---

## 1. Public Deployment, Versioning & Rollback

- **Public Deployment URL (HTTPS):** `https://172.198.70.170.sslip.io`
- **Version Endpoint:** `https://172.198.70.170.sslip.io/api/version` — trả JSON `{ commit, version, tag }` (ba chuỗi): `commit` là SHA đang chạy, đối chiếu tag `pa5`: `<commit-sha-cua-tag-pa5>`; `version` mặc định từ `backend/package.json` (có thể ghi đè bằng `APP_VERSION`); `tag` từ `APP_TAG` (rỗng nếu không truyền). Footer Web UI hiển thị 7 ký tự đầu của build-time `VITE_APP_COMMIT_SHA`. Contract: [`docs/contract/version.md`](docs/contract/version.md).
- **Metadata production đã ghi nhận (sau Run #2):** export [`observability-evidence-2026-12-23.json`](docs/tasks/PA5/submission/assets/observability-evidence-2026-12-23.json), `versionAtCapture`, lúc **19:22:14 +07 ngày 23/12** trả commit `1707f5d7475703d52bb15f5441fbbbd282801c88`, version `0.1.0`, tag field `pa5`. `tag` là `APP_TAG` cấu hình, chưa thay thế việc xác minh Git tag cuối ở T17; giữ placeholder SHA bản nộp phía trên tới khi đối chiếu tag/endpoint/footer. Không dùng metadata sau run làm bằng chứng SHA lúc bắt đầu run.
- **Access Credentials:** Xem file `ACCESS.md` đi kèm trong file `.zip` nộp trên Classroom _(đã thêm vào `.gitignore`, tuyệt đối không commit lên Git)_. Bao gồm: tài khoản mọi role (Admin, TA 1, TA 2, Student 1, Student 2) và quyền **read-only** vào Observability dashboard.

### Configuration locations

- Local dev: `~/LeetKOB/.env` (tạo từ `.env.example`).
- Production (Azure VM): `/home/azureuser/LeetKOB/.env`.
- `9router` data trên host: `/home/azureuser/.9router` (ngoài Git). Compose dùng named volume `9router-data`; đường dẫn host này không tự được bind mount vào container.
- Chỉ ghi đường dẫn cấu hình; không đưa giá trị secret vào tài liệu hoặc Git.
- Khi dev local, truyền `APP_COMMIT_SHA=$(git rev-parse --short HEAD)` cho backend và `VITE_APP_COMMIT_SHA=$(git rev-parse --short HEAD)` cho frontend để hiển thị SHA thay vì `dev`.
- Metadata `APP_COMMIT_SHA`, `APP_VERSION` (tùy chọn), `APP_TAG` được truyền từ shell qua Compose build args/runtime env; không cần lưu trong `.env`.
- CI (`eval-gate`): cấu hình qua GitHub Actions repository secrets `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`, `LLM_INPUT_USD_PER_MTOK`, `LLM_OUTPUT_USD_PER_MTOK` (chỉ tên biến, không ghi giá trị).

### How to Deploy

Hạ tầng gồm `postgres`, `migrate`, `api`, `worker`, `caddy` (frontend) và `9router`. Người vận hành chạy trên Azure VM (`ssh azureuser@172.198.70.170`), từ working tree sạch. Thay `pa5` bằng tag/commit cần triển khai nếu chưa gắn tag cuối cùng:

```bash
cd /home/azureuser/LeetKOB
git fetch origin --tags
git checkout pa5
APP_COMMIT_SHA=$(git rev-parse --short HEAD) APP_TAG=$(git describe --tags --exact-match 2>/dev/null || printf '') docker compose up -d --build
curl -sS https://172.198.70.170.sslip.io/api/version
```

Compose build frontend/Caddy, API và worker, khởi động PostgreSQL và chạy service `migrate` trước API/worker. Đợi API sẵn sàng nếu request đầu nhận lỗi lúc khởi động. Đối chiếu `commit` với `git rev-parse --short HEAD` và 7 ký tự đầu với footer Web UI; không chấp nhận giá trị fallback `dev` cho bản nộp.

Nếu database mới tinh, người vận hành seed tài khoản (gồm `observer@leettkob.dev`) sau khi migration hoàn tất:

```bash
docker compose run --rm api node scripts/seed-pa3.js
```

### How to Rollback

Chọn tag/commit ổn định có code tương thích schema hiện tại. Để kiểm thử `/api/version` và footer khi rollback, chọn bản đã có T04; bản cũ như `pa4` có thể chưa có endpoint này.

```bash
cd /home/azureuser/LeetKOB
git checkout <previous-tag-or-sha>
APP_COMMIT_SHA=$(git rev-parse --short HEAD) APP_TAG=$(git describe --tags --exact-match 2>/dev/null || printf '') docker compose up -d --build
curl -sS https://172.198.70.170.sslip.io/api/version
```

Các migration PA#5 bổ sung bảng/cột/chức năng (additive), nên rollback code thông thường **không cần chạy schema down**, với điều kiện bản code cũ tương thích schema và dữ liệu hiện tại. Không dùng `docker compose down -v`. Sao lưu bằng `pg_dump` trước bất kỳ thao tác down migration nào. `backend/package.json` hiện chỉ có script `db:migrate` chạy **up**, chưa có script down; không dùng script này để rollback schema. Nếu bổ sung/chạy script down sau này, phải sao lưu và kiểm tra riêng tác động dữ liệu trước.

Nếu thực sự cần lùi schema không tương thích, người vận hành phải sao lưu `pg_dump`, kiểm tra tác động dữ liệu và xác định đúng số migration cần lùi trước. Mỗi lần chạy lệnh cuối dưới đây lùi một migration; không chạy tự động trong bài kiểm thử rollback code:

```bash
docker compose stop api worker
docker compose run --rm migrate /app/node_modules/.bin/node-pg-migrate down
```

### Verify rollback and restore the original version

Chạy nguyên khối dưới đây trong Bash trên VM. Thay giá trị `PA5_ROLLBACK_REF` bằng tag/SHA ổn định đã có T04 (đã có `GET/version`). Script lưu commit và nhánh gốc (hoặc SHA nếu đang checkout tag/detached HEAD), kiểm tra rollback, rồi **luôn thử khôi phục và rebuild bản gốc khi thoát**, kể cả khi bước kiểm tra thất bại. Nếu restore gặp lỗi build/network, phải xử lý lỗi và chạy lại phần restore trước khi kết thúc; không coi lượt kiểm tra là thành công.

```bash
ssh azureuser@172.198.70.170
```

```bash
(
  set -euo pipefail
  cd /home/azureuser/LeetKOB
  PA5_ROLLBACK_REF='<previous-tag-or-sha-with-T04>'
  test -z "$(git status --porcelain)"
  PA5_ORIGINAL_SHA=$(git rev-parse HEAD)
  PA5_ORIGINAL_REF=$(git symbolic-ref --quiet --short HEAD || git rev-parse HEAD)
  git rev-parse --verify "${PA5_ROLLBACK_REF}^{commit}" >/dev/null

  verify_version() {
    PA5_VERSION_JSON=$(curl -fsS --retry 12 --retry-connrefused --retry-delay 5 \
      https://172.198.70.170.sslip.io/api/version)
    printf '%s\n' "$PA5_VERSION_JSON"
    docker compose exec -T \
      -e EXPECTED_COMMIT="$(git rev-parse --short HEAD)" \
      -e VERSION_JSON="$PA5_VERSION_JSON" api node -e '
        const actual = JSON.parse(process.env.VERSION_JSON);
        if (actual.commit !== process.env.EXPECTED_COMMIT) process.exit(1);
      '
  }

  restore_original() {
    PA5_TEST_EXIT=$?
    trap - EXIT
    git checkout "$PA5_ORIGINAL_REF" || exit 1
    test "$(git rev-parse HEAD)" = "$PA5_ORIGINAL_SHA" || exit 1
    APP_COMMIT_SHA=$(git rev-parse --short HEAD) APP_TAG=$(git describe --tags --exact-match 2>/dev/null || printf '') docker compose up -d --build || exit 1
    verify_version || exit 1
    exit "$PA5_TEST_EXIT"
  }
  trap restore_original EXIT

  # Rebuild and verify the original deployment first.
  APP_COMMIT_SHA=$(git rev-parse --short HEAD) APP_TAG=$(git describe --tags --exact-match 2>/dev/null || printf '') docker compose up -d --build
  verify_version
  git checkout "$PA5_ROLLBACK_REF"
  APP_COMMIT_SHA=$(git rev-parse --short HEAD) APP_TAG=$(git describe --tags --exact-match 2>/dev/null || printf '') docker compose up -d --build
  verify_version
  # EXIT trap restores the original branch/commit, rebuilds, and verifies again.
)
```

Sau khi script kết thúc thành công, mở Web UI và đối chiếu footer với 7 ký tự đầu của `git rev-parse --short HEAD` trên VM. Các lệnh này dành cho người vận hành; việc cập nhật tài liệu T05 không đồng nghĩa đã chạy deploy/rollback trên VPS.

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
  - Trong T14 Run #2 (80 bài đồng thời trên 1 VPS, giữ nguyên 9 chuẩn sandbox và gọi model thật), SLO **không đạt**: dashboard lúc 19:23 +07 ngày 23/12 báo `samples: 320` (cửa sổ 24h tích luỹ, gồm cả các run trước), `withinThreshold: 7`, `attainment: 0.0219` (2.19%), `met: false`; judge p50 **321.281s**, p95 **598.885s**. Đây là số liệu thực làm alert firing bên dưới, không phải SLO đạt.
- **Alert Rule & Bằng chứng đã kích hoạt:**
  - Ngưỡng Alert: rule **`judge-slo-breach`** — API kiểm tra mỗi 5 giây; firing khi `max(p95 judge time 15 phút gần nhất, tuổi job queued cũ nhất) > 60 giây` (cooldown 60 giây; ghi 1 dòng `obs_alerts` + 1 log `error` service `api` event `alert.fired` cùng timestamp, hiển thị trong mục Alert của `/observability`).
  - **Đã kích hoạt thực tế ngày 23/12 trên public deployment:**
    - Run #1 (17:02–17:04 +07): fired khi queue age tăng vì thiếu sandbox image — value 119.896s → 179.607s → 239.47s (p95 0s; log `alert.fired` trong file bằng chứng), ảnh trong `load/RESULT.md`.
    - Run #2 (17:18:56–17:27:56 +07): fired mỗi ~60s trong lúc 80 bài xếp hàng — value **61.668s** (17:18:56, queue 72) → 121.547s → 181.336s → 241.331s → 301.313s → 361.305s → 421.093s → 481.083s → 541.081s → 601.082s (17:27:56); ảnh lịch sử alert: [`load/assets/run2-first-alert-queue-67.png`](load/assets/run2-first-alert-queue-67.png) … [`load/assets/run2-request-rate-1577-queue-24.png`](load/assets/run2-request-rate-1577-queue-24.png).
    - Sau khi queue rỗng, alert tiếp tục firing theo p95 (17:28:56–17:42:57 +07): value 598.885s → 605.98s → **613.678s** → 620.974s → **628.008s**; ảnh cuối: [`load/assets/run2-final-judge-spend-alert-history.png`](load/assets/run2-final-judge-spend-alert-history.png).
    - **Bằng chứng log khớp thời điểm:** file [`docs/tasks/PA5/submission/assets/observability-evidence-2026-12-23.json`](docs/tasks/PA5/submission/assets/observability-evidence-2026-12-23.json) chụp read-only từ `GET /observability/overview` + `GET /observability/logs?level=error&limit=200` lúc 19:23 +07: **20/20** mục trong `alert.history` khớp đúng timestamp và value với 20 dòng `obs_logs` event `alert.fired`; toàn bộ 28 dòng `alert.fired` trả về (17:02:11–17:42:57 +07) có `fields.p95Seconds`, `fields.oldestAgeSeconds`, `fields.queueDepth`. File cũng ghi 6 dòng `model.call` mẫu trên production (model `ocg/deepseek-v4.1-flash`, outcome `ok`) và ảnh hưởng chi phí model của Run #2: 80 calls, **$0.0433824** (~$0.000542/bài).
    - Giới hạn ghi nhận: `logs?limit=200` chỉ trả 200 dòng mới nhất mỗi level nên dòng fired 17:01 +07 không nằm trong export (được ghi trong bảng Run #1 của `load/RESULT.md`); export không chứa credential/token.

---

## 5. Load Test (80 Concurrent Submissions)

- **Dành cho giảng viên:** Toàn bộ gói kiểm thử nằm trong thư mục [`load/`](load/). Xem [`load/README.md`](load/README.md) trước khi chạy để chuẩn bị lab, 80 tài khoản sinh viên và các biến môi trường; kết quả VPS và ảnh minh chứng nằm trong [`load/RESULT.md`](load/RESULT.md) và [`load/assets/`](load/assets/).
- **Thành phần:** [`load/Dockerfile`](load/Dockerfile) đóng gói **k6**, script [`load/submit-burst.js`](load/submit-burst.js), fixture C++ [`load/fixtures/sort.cpp`](load/fixtures/sort.cpp); kiểm tra local ban đầu ở [`load/SMOKE.md`](load/SMOKE.md). Script nộp từ 80 tài khoản khác nhau vào cùng lab trong ≤ 10 giây, giữ nguyên 9 chuẩn sandbox `M1`–`M9`.
- **Lệnh chạy lại từ thư mục gốc repo:** Chuẩn bị `LOADTEST_PASSWORD`, `OBSERVER_EMAIL`, `OBSERVER_PASSWORD` trong shell theo README (không ghi giá trị vào Git); lab `loadtest-sorting` phải được seed, chưa Publish và còn hạn.

  ```bash
  docker build -t leetkob-load -f load/Dockerfile load
  export BASE_URL=https://172.198.70.170.sslip.io/api
  export LAB_ID=loadtest-sorting LOADTEST_COUNT=80 POLL_TIMEOUT_SEC=900
  export LOADTEST_RUN_ID="pa5-rerun-$(date +%s)"
  docker run --rm -e BASE_URL -e LAB_ID -e LOADTEST_COUNT -e POLL_TIMEOUT_SEC \
    -e LOADTEST_RUN_ID -e LOADTEST_PASSWORD -e OBSERVER_EMAIL -e OBSERVER_PASSWORD \
    -e INSECURE_SKIP_TLS_VERIFY=false leetkob-load
  ```

  Burst/polling có giới hạn 15 phút; pre-login/setup diễn ra trước burst và cần tính thêm nếu giới hạn thời gian bên ngoài bao gồm cả setup. Container chỉ cần mạng, không cần mounts.

- **Cấu hình VPS do người vận hành cung cấp:** Azure Standard B2as v2, **2 vCPU / 8 GiB RAM**, threads/core 2, Ubuntu 24.04 Linux, generation V2, x64; VM Agent Ready, version 2.16.0.2. Đây là cấu hình, không phải số đo CPU/RAM trong Run #2.
- **Kết quả Run #2 (`pa5-run2-1798021070`):** HTTP accepted / final judged / failed **80 / 80 / 0**; **0** submission trùng, **0** HTTP `5xx`, **0** retry `429`.
- **Thời gian end-to-end k6:** p50 **325.1965s**, p95 **600.0925s**; queue drain **628.909s** (~10m28.9s). Đây là số liệu theo run, khác với cửa sổ tích luỹ trên dashboard.
- **Model:** **80** calls, chi phí thực **$0.0433824** từ observability theo submission.
- **Nút thắt và khắc phục:** Run #1 thất bại do thiếu image `leetkob-sandbox:latest`; build image trên VM rồi Run #2 thành công, không sửa code hoặc nới sandbox. Queue FIFO của worker là nút thắt hiệu năng được quan sát; chưa có commit tối ưu concurrency. Chi tiết, giới hạn bằng chứng và đề xuất tiếp theo ở [`load/RESULT.md`](load/RESULT.md).

- **Chỉ số suy ra từ Run #2:** throughput khoảng **0.1272 bài/s**, **7.8614s/job**, còn **271.091s** so với giới hạn scenario 900s; chi phí model **$0.00054228/bài**. CPU/RAM usage và provider HTTP 429 chưa được đo. [`load/RESULT.md`](load/RESULT.md) tách riêng dự phóng lý thuyết 2-way concurrency (~314.455s nếu scaling hoàn hảo) khỏi kết quả đo thật; chưa có thử nghiệm hoặc commit tối ưu concurrency.

---

## 6. Incident Post-mortem

- **Báo cáo sự cố:** [`docs/postmortem/2026-12-02-9router-model-id-change.md`](docs/postmortem/2026-12-02-9router-model-id-change.md)
- **Tóm tắt:** 9router 0.5.123 đổi model id Gemini 3.8 Flash (`ag/gemini-3.8-flash` → `ag/gemini-3.8-flash-tiered`) nhưng id cũ vẫn hiện trong danh sách; mọi call dùng id cũ bị Google trả 404 trong ~23 phút, guardrail chuyển thành `unsure` (không sai điểm). Fix `e093984` + dev-run `336db2a`; đủ 7 mục kèm timeline có bằng chứng, follow-up đã xong và kế hoạch cải thiện phát hiện.

---

## 7. Walkthrough Video (≤ 10 phút)

- **Link video (quay 1 mạch không cắt sau khi gắn tag `pa5`):** `https://drive.google.com/drive/u/1/folders/1ynFemlzQF6kdP4dElDZdfmtRhkBfuAB8`
- **Nội dung:** Thực hiện đủ 6 bước end-to-end trên public HTTPS URL `https://172.198.70.170.sslip.io` (tạo lab → nộp bài & thấy SSE tự cập nhật → TA duyệt & Publish → xem điểm → gửi appeal → từ chối/chấp nhận).

## 8. Submission preparation status (T17/T18)

- [SELF_ASSESSMENT_REPORT.md](SELF_ASSESSMENT_REPORT.md): tự đánh giá **86/100** theo bằng chứng hiện có; bản personal được đồng bộ.
- Đã tạo ACCESS.md (Git-ignore, chỉ trong zip) và xác minh login đủ admin, 2 TA, 2 student, observer; observer đọc overview 200, submit bị chặn 403. Không đưa credential vào tài liệu public.
- Gói rà soát: `23120190-23120202-23120242_86.zip` trong thư mục `submission-packages/` cạnh repository; gồm `.git`, SELF_ASSESSMENT_REPORT.md và ACCESS.md, loại `.env`, marking.env, khóa riêng và node_modules.
- T17 chưa hoàn tất: remote main/dev phân kỳ, chưa có Git tag pa5, endpoint đang trả SHA 1707f5d…, bundle chưa xác nhận cùng SHA. Link Drive ở mục 7 được giữ nguyên theo yêu cầu; chưa xác minh nội dung/thời lượng.
- T18 đã chuẩn bị artifact; chưa nộp Classroom. Cần đóng lại zip sau khi release/tag/tài liệu cuối được chốt. Chi tiết: [RELEASE-STATUS.md](docs/tasks/PA5/submission/RELEASE-STATUS.md).
