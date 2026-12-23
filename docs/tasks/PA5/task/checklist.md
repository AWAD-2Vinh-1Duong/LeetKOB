# PA#5 — Task Checklist: Final Build, Running and Observed

- **Nhóm:** AWAD-2Vinh-1Duong (`23120190` Thế Vinh · `23120202` Quang Vinh · `23120242` Bình Dương)
- **Hạn nộp (Due date):** Thứ Tư, **23/12/2026, 22:00** _(mốc cũ 16/12 không còn áp dụng)_
- **Cửa sổ chấm (Marking window):** Thứ Năm, **24/12 – Thứ Tư, 30/12/2026, 22:00** _(giữ deployment tag `pa5` chạy ổn định)_
- **Phân công 3 mảng:**
  - **Nhóm A — Sản phẩm & UX (`@Quang Vinh`):** Appeals (BE + FE + contract), Publishing polish & Real-time **SSE**
  - **Nhóm B — Hạ tầng, Triển khai & Chịu tải (`@Dương`):** Deploy tag `pa5` trên Azure VM, `/version` + rollback, Load test **`k6`** (`load/` + `load/RESULT.md`), video walkthrough
  - **Nhóm C — Observability, Post-mortem & Tài liệu (`@Thế Vinh`):** Azure Monitor / Log Analytics / Application Insights, structured logs + tracing xuyên queue + SLO & Alert, Incident post-mortem (`9router 0.5.123`), `PA5.md`, `AI-LOG.md`, `SELF_ASSESSMENT_REPORT.md`

---

## Giai đoạn 0: Khởi tạo, Bảo mật & Chốt cấu hình (18/12/2026)

- [x] **T01** — **Tạo cấu trúc thư mục PA#5 & bảo vệ `ACCESS.md`**
  - **Phụ trách:** `@Dương`
  - **Chi tiết:** Tạo `docs/tasks/PA5/{context,task,submission}/` (nếu chưa có) và `docs/postmortem/`. Thêm `ACCESS.md` vào `.gitignore` **ngay trước khi tạo file** để tránh commit nhầm tài khoản lên Git.
  - **Tiêu chí xong:** `git check-ignore ACCESS.md` trả về `ACCESS.md`; commit `chore(docs): init PA5 workspace and ignore ACCESS.md`.

- [x] **T02** — **Xác minh quyền đọc (Read-only) trên Azure Monitor cho giảng viên**
  - **Phụ trách:** `@Thế Vinh` (phối hợp `@Dương`)
  - **Chi tiết:** Kiểm tra Azure Subscription của VM xem có tạo được tài khoản/Guest user (Entra ID) gắn role **Reader** tối thiểu cho Azure Monitor / Log Analytics / Application Insights để điền vào `ACCESS.md` không. _(Nếu tài khoản sinh viên bị chặn tạo Guest user, chốt sớm phương án dự phòng tự host Grafana/Prometheus/Tempo trên VM)._
  - **Kết quả 22/12:** Azure tạo được Application Insights nhưng tenant VNU-HCMUS chặn mời guest (`Insufficient privileges`), không cấp được read-only → chốt phương án C (in-app observability + role `observer`); ghi trong `context-22-12.md`.

- [x] **T03** — **Chốt quy tắc `Publishing` & `Appeals` từ Product Owners' FAQ**
  - **Link FAQ:** https://github.com/tkob-team/LeeTKOB-FAQ/blob/main/FAQ.md
  - **Phụ trách:** `@Dương`
  - **Chi tiết:** Đã đối chiếu các mục chính thức liên quan tới PA#5: **FAQ-08** (ẩn kết quả trước Publish; ẩn `unsure`, mẫu 10%, đề xuất đã bác sau Publish), **FAQ-11** (điểm `max(0, 10 - tổng mức trừ)`, trừ 1 lần/ràng buộc), **FAQ-12** (Publish khi hết hạn & sạch queue, idempotent, không huỷ công bố; TA vẫn tự sửa điểm từng bài sau Publish kèm lý do), **FAQ-13** (khiếu nại từng khoản trừ trong **7 ngày**, bắt buộc lý do cả 2 chiều chấp nhận/bác), **FAQ-14** (mỗi khoản trừ chỉ khiếu nại 1 lần, không mở lại sau khi bác).
  - **Tiêu chí xong:** Không còn TODO về FAQ Appeals.

---

## Giai đoạn 1: Deployment `pa5`, Versioning & Rollback — Nhóm B (18/12 – 19/12/2026)

- [x] **T04** — **Thêm endpoint `GET /version` và footer hiển thị commit SHA**
  - **Phụ trách:** `@Dương`
  - **Phụ thuộc:** `T01`
  - **Chi tiết:** Hiện tại chưa có `/version` hay SHA footer trong `backend/src/app.js` và `frontend/src/app/layout/AppShell.jsx`. Truyền `APP_COMMIT_SHA` qua build args trong `docker-compose.yml` (`backend/Dockerfile.app`, `frontend/Dockerfile`), expose `GET /version` (trả `{ commit, version, tag }`) và hiển thị commit hash rút gọn trên footer của `AppShell.jsx`. Kèm contract/unit test.
  - **Tiêu chí xong:** Mở `GET /version` và footer trên local đều hiển thị đúng SHA; `npm run check` xanh.
    Sử dụng lệnh sau để GET/version ở local: curl -ik https://localhost/api/version HTTP/2 200  
    -i: Hiển thị mã trạng thái HTTP (HTTP/2 200, 502,...) và header (x-request-id,...) để dễ biết lỗi nếu có.  
    -k: Bỏ qua cảnh báo chứng chỉ TLS tự ký của Caddy trên localhost.
  - **Kết quả 23/12:** PR #61 (`60ba8de`, `ea3f5a2`) — `GET /version` public trả `{ commit, version, tag }`, contract `docs/contract/version.md`, test `backend/tests/version/version.test.js`; build args `APP_COMMIT_SHA`/`APP_VERSION`/`APP_TAG` trong compose + 2 Dockerfile; footer `AppShell` hiển thị 7 ký tự đầu của `VITE_APP_COMMIT_SHA`.

- [x] **T05** — **Tài liệu hóa quy trình Deploy & Rollback**
  - **Phụ trách:** `@Dương`
  - **Phụ thuộc:** `T04`
  - **Chi tiết:** Ghi rõ trong bản nháp `PA5.md`: lệnh deploy lên Azure VM (`docker compose`), nơi lưu biến môi trường từng môi trường (không ghi giá trị secret), và lệnh rollback về tag/image trước đó (kèm cách kiểm tra `/version` sau rollback).
  - **Tiêu chí xong:** Có mục Deploy & Rollback rõ ràng, làm được ngay trong tình huống khẩn cấp.
  - **Phối hợp:** Thế Vinh bổ sung cấu hình local/CI, `APP_TAG`, seed và hướng dẫn migration trên dev; đã hợp nhất với tài liệu T05 của Dương.
  - **Hoàn tất 23/12:** `PA5.md` mục 1 ghi đường dẫn cấu hình, deploy/rollback, lưu ý migration và lệnh kiểm chứng có khôi phục phiên bản ban đầu; chưa chạy thao tác trên VPS.

---

## Giai đoạn 2: Appeals & Real-time SSE — Nhóm A (18/12 – 20/12/2026)

- [x] **T06** — **Đặc tả Contract & Migration cho Appeals (theo FAQ-13/14)**
  - **Phụ trách:** `@Quang Vinh`
  - **Phụ thuộc:** `T03`
  - **Chi tiết:** Viết `docs/contract/appeals.md` (chuẩn RFC 9457) và migration `backend/migrations/*_appeals.sql`. Bảng `appeals` lưu `submission_id`, `lab_id`, `student_id`, `verdict_id` (thêm ràng buộc **`UNIQUE (verdict_id)`** — mỗi khoản trừ chỉ khiếu nại 1 lần theo FAQ-14), `reason` (không rỗng), `status` (`pending`, `rejected`, `accepted`), `decided_by`, `decided_at`, `decision_reason`, timestamps. Ràng buộc rõ:
    - Chặn `409` nếu lab chưa `Publish`, quá hạn **7 ngày** kể từ `published_at` (FAQ-13), không phải khoản trừ, hoặc đã tồn tại appeal cho `verdict_id` đó (FAQ-14).
    - Chặn `403`/`404` nếu sinh viên appeal bài của người khác.
    - Không có thao tác mở lại appeal đã `rejected` trên luồng sinh viên (FAQ-14).
  - **Tiêu chí xong:** Migration chạy sạch lên/xuống (`npm run db:migrate`); contract doc khớp schema.

- [x] **T07** — **Cài đặt Backend API cho Appeals & Contract Tests**
  - **Phụ trách:** `@Quang Vinh`
  - **Phụ thuộc:** `T06`
  - **Chi tiết:** Tạo module `backend/src/modules/appeals/` (controller, service, repository) cho phép: sinh viên gửi/xem appeal của mình; TA phụ trách lab xem danh sách, **chấp nhận** (gỡ khoản trừ, tính lại điểm `max(0, 10 - tổng mức trừ)` theo FAQ-11) hoặc **từ chối**, **bắt buộc nhập `decision_reason` cho cả hai chiều** (FAQ-13) và lưu rõ _ai duyệt, khi nào, lý do_. Viết test trong `backend/tests/appeals/` phủ đủ happy path và các ca từ chối (trước publish, quá hạn 7 ngày, khiếu nại lần 2, sai chủ sở hữu, TA lớp khác, thiếu lý do quyết định).
  - **Tiêu chí xong:** `npm run check` xanh; test phủ cả happy path và error cases theo RFC 9457.

- [x] **T20** — **Bổ sung API & Audit log cho TA sửa điểm sau Publish + rà soát Publish/FAQ-08**
  - **Phụ trách:** `@Quang Vinh`
  - **Phụ thuộc:** `T07`
  - **Chi tiết:** Bổ sung endpoint cho phép TA tự sửa điểm từng bài sau Publish (khi phát hiện chấm sai/bác nhầm appeal — FAQ-12/14), **bắt buộc nhập lý do**, lưu audit log (ai, lúc nào, điểm cũ → điểm mới, lý do) và trả về điểm mới + lý do cho sinh viên. Kiểm tra lại API `Publish` đảm bảo đúng FAQ-12 (hết hạn nộp, queue sạch, idempotent, không có huỷ công bố) và API sinh viên sau Publish **không lộ** `unsure`, mẫu 10% hay đề xuất TA đã bác (FAQ-08).
  - **Tiêu chí xong:** Có test kiểm chứng sửa điểm sau Publish, idempotency của `Publish`, và test xác nhận API sinh viên không rò rỉ dữ liệu bị ẩn theo FAQ-08.

- [x] **T08** — **Cài đặt Frontend UI cho Appeals & Xem điểm sau Publish**
  - **Phụ trách:** `@Quang Vinh`
  - **Phụ thuộc:** `T07`, `T20`
  - **Chi tiết:** Tạo `frontend/src/features/appeals/` (theo convention `api/`, `components/`, `pages/` của `README.md`):
    - Phía **Student**: trang kết quả sau Publish chỉ hiển thị các khoản trừ đã xác nhận (ẩn hoàn toàn `unsure`/mẫu 10%/đề xuất đã bác — FAQ-08); form gửi khiếu nại từng khoản trừ (hiện hạn 7 ngày, vô hiệu hoá/ẩn nút gửi lại với khoản đã khiếu nại — FAQ-13/14); hiển thị trạng thái và `decision_reason` của TA.
    - Phía **TA**: trang/tab xử lý appeals của lab (lọc, xem bằng chứng, bấm chấp nhận/từ chối — **bắt buộc ô lý do**) và nút sửa điểm tay sau Publish kèm ô lý do.
  - **Tiêu chí xong:** Hoàn chỉnh luồng 6 bước trên UI (tạo lab → nộp → duyệt & Publish → xem điểm → khiếu nại → từ chối/chấp nhận hoặc TA sửa điểm sau Publish); `npm run build` & `npm run check` xanh.

- [x] **T09** — **Nâng cấp Real-time results từ Polling lên SSE (Server-Sent Events)**
  - **Phụ trách:** `@Quang Vinh`
  - **Phụ thuộc:** `T04`
  - **Chi tiết:** Hiện tại `SubmissionStatusPage.jsx` đang polling 1.5s và dừng ngay khi đạt `judged`/`failed` (nên không tự cập nhật khi TA Publish sau đó).
    - **Backend:** Thêm SSE endpoint (vd `GET /submissions/:id/events`) có xác thực chủ sở hữu, đẩy sự kiện khi đổi trạng thái (`queued` → `running` → `judged`/`failed`) và khi có sự kiện `published` / `appeal_decided` (kèm heartbeat giữ kết nối).
    - **Caddyfile:** Đảm bảo không buffer response cho route `/api/submissions/*/events` (`flush_interval -1`).
    - **Frontend:** Cập nhật `frontend/src/features/submissions/` dùng `EventSource` (hoặc fetch stream gửi Bearer token) để tự cập nhật không cần reload; có fallback hợp lý nếu mất kết nối.
  - **Tiêu chí xong:** Mở trang bài nộp, thấy trạng thái tự nhảy qua SSE trên DevTools Network (`text/event-stream`) mà không cần F5; không rò rỉ listener khi unmount.

---

## Giai đoạn 3: Observability (Azure Monitor), SLO & Alert — Nhóm C (18/12 – 21/12/2026)

- [x] **T10** — **Structured logging (`pino`) & truyền Correlation ID / Trace context xuyên queue**
  - **Phụ trách:** `@Thế Vinh`
  - **Phụ thuộc:** `T01`
  - **Chi tiết:** Hiện `backend/src/middlewares/request-context.middleware.js` mới tạo `x-request-id` phía API, chưa truyền sang `worker.js`.
    - Thêm cột `request_id` và `traceparent` vào bảng `judge_jobs` (migration mới).
    - Khi API đẩy job vào `judge_jobs`, lưu `x-request-id` và `traceparent`. Khi `worker.js` lấy job, đọc ra gắn vào mọi dòng log `pino` (`level`, `time`, `service`, `id`/`submissionId`) và tạo child span.
    - **Cấm tuyệt đối** log API key, `JWT_SECRET`, hoặc tên/MSSV sinh viên (tránh bị trần 4/20 điểm).
  - **Tiêu chí xong:** Tra 1 `submissionId` thấy đủ log từ HTTP API → queue → worker/sandbox → hard rules → model call → lưu verdict; test xác nhận không lọt PII/key trong log.

- [x] **T11** — **Distributed Tracing (OpenTelemetry) & Azure Application Insights** _(triển khai bằng span in-app theo T02: `obs_spans` + W3C `traceparent` qua `judge_jobs`)_
  - **Phụ trách:** `@Thế Vinh`
  - **Phụ thuộc:** `T10`, `T02`
  - **Chi tiết:** Tích hợp OpenTelemetry / Application Insights SDK cho cả `api` và `worker`. Bọc span xuyên suốt: HTTP request → enqueue `judge_jobs` → worker dequeue → sandbox run → hard rules → từng lần gọi LLM (gắn attribute: tên model, `input_tokens`, `output_tokens`, `cost_usd`, timeout/error) → save verdict. Xuất telemetry về Azure Monitor (hoặc backend đã chốt ở `T02`).
  - **Tiêu chí xong:** Xem được 1 trace liền mạch (không đứt đoạn ở hàng đợi DB) của một bài nộp C++ có gọi LLM.

- [x] **T12** — **Dashboard Metrics, định nghĩa SLO & kích hoạt Alert thực tế** _(code xong 22/12: dashboard `/observability`, SLO `judge-within-60s`, alert `judge-slo-breach`; đã sửa alert kiểm tra định kỳ ở API và loại span lỗi khỏi SLO)_
  - **Phụ trách:** `@Thế Vinh`
  - **Phụ thuộc:** `T11`
  - **Chi tiết:** Dựng Dashboard (Azure Monitor Workbook/Dashboard) hiển thị đủ chỉ số:
    - Request rate & error rate (`4xx`/`5xx`).
    - Queue depth & tuổi job cũ nhất (`oldest queued job age`).
    - Judge time (p50/p95).
    - Model calls: count, latency, errors, timeouts.
    - Tỷ lệ `unsure` & tổng chi phí model so với cap.
    - Định nghĩa ít nhất **1 SLO** rõ ràng (vd: _95% bài nộp có kết quả chấm trong ≤ 60 giây_).
    - Tạo **1 Alert rule** gắn với SLO đó và **chủ động kích hoạt ít nhất 1 lần** (lúc load test hoặc hạ ngưỡng tạm), chụp màn hình lịch sử alert khớp thời điểm trong log.
  - **Tiêu chí xong:** Có link dashboard (read-only vào `ACCESS.md`), định nghĩa SLO, và bằng chứng alert đã firing ít nhất 1 lần.
  - **Kết quả 23/12:** alert `judge-slo-breach` fired thật trong T14 Run #2: 17:18:56–17:27:56 +07 theo queue age (61.668s → 601.082s), 17:28:56–17:42:57 +07 theo p95 (598.885s → 628.008s); Run #1 fired 17:02–17:04 +07. Log `obs_logs` event `alert.fired` khớp **20/20** mục `alert.history` cùng timestamp/value trong `docs/tasks/PA5/submission/assets/observability-evidence-2026-12-23.json` (28 dòng log, kèm 6 mẫu `model.call` `ocg/deepseek-v4.1-flash`); ảnh lịch sử ở `load/assets/`; dashboard lúc 19:23 +07 báo SLO attainment 2.19% (`met: false`), judge p95 598.885s.

---

## Giai đoạn 4: Load Test (`k6`) & Tối ưu Nút thắt — Nhóm B (20/12 – 21/12/2026)

- [x] **T13** — **Chuẩn bị 80 tài khoản sinh viên thử & đóng gói `load/` với `k6`**
  - **Phụ trách:** `@Dương`
  - **Phụ thuộc:** `T04`, `T09`
  - **Chi tiết:** Viết script seed idempotent tạo đủ **80 tài khoản sinh viên khác nhau** (ghi danh cùng 1 lớp/lab) để chạy load test. Tạo thư mục `load/` gồm script `k6` (vd `load/submit-burst.js`) và `load/Dockerfile` (dựa trên `grafana/k6`):
    - Nhận `BASE_URL`, lab & credentials qua env (không hardcode secret).
    - Gửi **80 bài nộp đồng thời từ 80 tài khoản khác nhau trong ≤ 10 giây** vào cùng 1 lab (giữ nguyên toàn bộ 9 chuẩn sandbox).
    - Poll (hoặc theo dõi) đến khi cả 80 bài ra kết quả cuối (giới hạn timeout ≤ 15 phút), retry hợp lý nếu gặp `429`.
    - In đầy đủ báo cáo: accepted, final judged, failed (+ status), duplicate count, `p50`/`p95`, thời gian xả queue (`drain time`), số bài gọi model, chi phí thực.
  - **Tiêu chí xong:** Build và chạy thử container `load/` trên local/staging với tập nhỏ thành công.
  - **Kết quả T13:** `load/SMOKE.md` — seed 80 chạy hai lần không trùng; k6 HTTPS local 3/3 Accepted/judged với sandbox thật, MODEL_OFF=1. T14 tải 80 public/model thật chưa chạy.

- [x] **T14** — **Chạy Load Test 80 bài trên Public Deployment & Viết `load/RESULT.md`**
  - **Phụ trách:** `@Dương` (phối hợp `@Thế Vinh` theo dõi dashboard/alert)
  - **Phụ thuộc:** `T12`, `T13`
  - **Chi tiết:** Deploy bản tích hợp lên Azure VM (`https://172.198.70.170.sslip.io`), chạy container `k6` đủ **80/80 bài** khi bật nguyên 9 chuẩn sandbox. Chụp ảnh dashboard đúng lúc tải cao (và ảnh alert nếu kêu). Phân tích nút thắt cổ chai đầu tiên (CPU VPS, số worker song song, DB pool hay rate limit LLM), commit sửa tối ưu nếu cần rồi chạy lại xác nhận: **80/80 ra kết quả cuối, 0 duplicate, 0 lỗi `5xx`**.
  - **Tiêu chí xong:** Hoàn tất `load/RESULT.md` kèm raw output, ảnh dashboard, nút thắt cổ chai và commit tối ưu.

  - **Kết quả:** [`load/RESULT.md`](../../../../load/RESULT.md) — Run #1 thất bại vì thiếu image sandbox; build image trên VM rồi Run #2 đạt 80/80 judged, 0 duplicate/5xx, drain 628.909s, 80 model calls/$0.0433824; ảnh Run #2 ở `load/assets/`. Không có thay đổi code hay commit tối ưu; SHA deployment chưa được ghi trong bằng chứng.

---

## Giai đoạn 5: Post-mortem, Tài liệu & Nộp Bài (21/12 – 23/12/2026 trước 22:00)

- [x] **T15** — **Viết Incident Post-mortem (`9router 0.5.123` đổi model id)**
  - **Phụ trách:** `@Thế Vinh`
  - **Phụ thuộc:** `T12`
  - **Chi tiết:** Tạo file `docs/postmortem/2026-12-02-9router-model-id-change.md` (ghi đúng ngày xảy ra sự cố) đủ **7 mục bắt buộc**:
    1. _Summary_
    2. _Impact_
    3. _Timeline_ (kèm múi giờ `+07:00`, mỗi dòng dẫn bằng chứng log/commit/ảnh thật)
    4. _Detection_ (liên hệ với việc health check cũ chỉ check HTTP `200`, và cách cải thiện bằng alert/nội dung ở PA#5)
    5. _Root cause_ (cơ chế kỹ thuật của `9router 0.5.123` đổi `ag/gemini-3.8-flash` → `ag/gemini-3.8-flash-tiered` và trả HTTP `200` kèm thông báo lỗi)
    6. _Fix_ (link commit/PR sửa model id & bằng chứng kiểm chứng)
    7. _Follow-up_ (mỗi mục có người phụ trách + trạng thái; tối thiểu **1 mục đã xong** và **1 mục cải thiện khả năng phát hiện**).
  - **Tiêu chí xong:** Đủ 7 mục, không đổ lỗi chung chung, mọi dẫn chứng khớp timestamp.

- [x] **T16** — **Cập nhật `PA5.md`, `AI-LOG.md` và `SELF_ASSESSMENT_REPORT.md`** _(đã điền observability/postmortem/FAQ/CI/version/deploy/alert evidence/load results 23/12; còn chờ T17 gắn tag `pa5` + deploy + video, T18 `ACCESS.md` + zip, và tạo `SELF_ASSESSMENT_REPORT.md` trong zip)_
  - **Phụ trách:** `@Thế Vinh` (phối hợp `@Dương`, `@Quang Vinh`)
  - **Phụ thuộc:** `T05`, `T08`, `T09`, `T12`, `T14`, `T15`
  - **Chi tiết:**
    - `PA5.md` ở thư mục gốc: public URL & `/version`, hướng dẫn deploy & rollback, mục FAQ đã trích dẫn (**FAQ-08**, **FAQ-11**, **FAQ-12**, **FAQ-13**, **FAQ-14** theo `T03`), link dashboard + SLO + bằng chứng alert, lệnh chạy `load/` + link `load/RESULT.md`, link post-mortem, link video walkthrough.
    - `AI-LOG.md`: thêm entry **PA#5** lên **trên cùng** (ghi các mục _Changed / Rejected_ thực tế + **chi phí thực của 1 lab đọc từ metrics**, không dùng số ước tính).
    - `SELF_ASSESSMENT_REPORT.md`: tự đánh giá 6 tiêu chí (100 điểm) kèm dẫn chứng cụ thể.
  - **Tiêu chí xong:** Toàn bộ số liệu nhất quán giữa `PA5.md`, `AI-LOG.md`, `load/RESULT.md` và `SELF_ASSESSMENT_REPORT.md`.
  - **Rà soát T16:** Đã cập nhật bản làm việc `PA5-SELF_ASSESSMENT_REPORT.md` (ngoài repo LeetKOB) đủ sáu tiêu chí, bằng chứng và giới hạn; đã tự chấm 86/100, tạo bản `SELF_ASSESSMENT_REPORT.md` ở gốc repo/gói rà soát; T17/T18 chưa được xác nhận hoàn tất.

- [ ] **T17** — **Gắn Tag `pa5`, Deploy chính thức & Quay Video Walkthrough (≤ 10 phút)**
  - **Phụ trách:** `@Dương`
  - **Phụ thuộc:** `T16`
  - **Chi tiết:** Merge toàn bộ nhánh vào `main` qua PR (giữ nguyên commit nguyên tử), gắn tag `pa5` và push (`git tag pa5 && git push origin pa5`). Deploy đúng commit tag `pa5` lên Azure VM, kiểm tra `/api/version` trả đúng SHA của tag `pa5`. Sau đó quay **1 mạch không cắt** (≤ 10 phút) thực hiện trọn luồng 6 bước (tạo lab → nộp bài & thấy SSE tự nhảy → duyệt & Publish → xem điểm → khiếu nại → từ chối/chấp nhận) trên public HTTPS URL; dán link video vào `PA5.md`.
  - **Tiêu chí xong:** Repo public, tag `pa5` đúng commit, server sống qua HTTPS, video truy cập được.

  - **Nhắc chốt SHA:** Sau khi gắn tag, chạy `git rev-parse --short pa5`, điền SHA thật thay `<commit-sha-cua-tag-pa5>` trong `PA5.md`; kiểm tra `/api/version` trả cùng SHA và footer Web UI hiện đúng 7 ký tự đầu. Ghi SHA trong commit tài liệu tiếp theo, không di chuyển tag chỉ để cập nhật placeholder.

  - **Kiểm tra hiện tại:** repo public và HTTPS/version hoạt động; main/dev phân kỳ, remote chưa có tag pa5; bundle chưa xác nhận SHA trùng endpoint. Giữ nguyên link Drive do người dùng cung cấp, chưa xác minh video. Xem `docs/tasks/PA5/submission/RELEASE-STATUS.md`.

- [ ] **T18** — **Tạo `ACCESS.md` (chỉ để trong `.zip`) & Đóng gói Nộp Bài**
  - **Phụ trách:** `@Dương` (rà soát cùng cả nhóm)
  - **Phụ thuộc:** `T17`
  - **Chi tiết:** Tạo `ACCESS.md` chứa URL deployment, tài khoản mọi role (gồm cả Student thứ 2), và quyền **read-only** vào Azure Monitor / Observability dashboard. Kiểm tra `git status` chắc chắn `ACCESS.md` **không bị staged/committed**. Đóng gói file `23120190-23120202-23120242_<tong_diem>.zip` (**kèm `.git`**, `SELF_ASSESSMENT_REPORT.md` và `ACCESS.md`).
  - **Tiêu chí xong:** Nộp `.zip` lên Classroom trước **22:00 ngày 23/12/2026**; tổng điểm trên tên file khớp `SELF_ASSESSMENT_REPORT.md`. Giữ server chạy xuyên suốt 24/12 – 30/12 (và đến hết vấn đáp PA#6).

  - **Đã chuẩn bị T18:** ACCESS.md Git-ignore, login đủ 6 account đã xác minh; report chuẩn tên và zip rà soát tổng 86. Chưa nộp Classroom, chưa chốt release/tag T17 nên chưa tick hoàn tất T18.
