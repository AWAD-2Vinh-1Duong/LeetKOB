# PA#5 — Task Checklist: Final Build, Running and Observed

- **Nhóm:** AWAD-2Vinh-1Duong (`23120190` Thế Vinh · `23120202` Quang Vinh · `23120242` Bình Dương)
- **Hạn nộp (Due date):** Thứ Tư, **23/12/2026, 22:00** *(mốc cũ 16/12 không còn áp dụng)*
- **Cửa sổ chấm (Marking window):** Thứ Năm, **24/12 – Thứ Tư, 30/12/2026, 22:00** *(giữ deployment tag `pa5` chạy ổn định)*
- **Phân công 3 mảng:**
  - **Nhóm A — Sản phẩm & UX (`@Quang Vinh`):** Appeals (BE + FE + contract), Publishing polish & Real-time **SSE**
  - **Nhóm B — Hạ tầng, Triển khai & Chịu tải (`@Dương`):** Deploy tag `pa5` trên Azure VM, `/version` + rollback, Load test **`k6`** (`load/` + `load/RESULT.md`), video walkthrough
  - **Nhóm C — Observability, Post-mortem & Tài liệu (`@Thế Vinh`):** Azure Monitor / Log Analytics / Application Insights, structured logs + tracing xuyên queue + SLO & Alert, Incident post-mortem (`9router 0.5.123`), `PA5.md`, `AI-LOG.md`, `SELF_ASSESSMENT_REPORT.md`

---

## Giai đoạn 0: Khởi tạo, Bảo mật & Chốt cấu hình (18/12/2026)

- [ ] **T01** — **Tạo cấu trúc thư mục PA#5 & bảo vệ `ACCESS.md`**
  - **Phụ trách:** `@Dương`
  - **Chi tiết:** Tạo `docs/tasks/PA5/{context,task,submission}/` (nếu chưa có) và `docs/postmortem/`. Thêm `ACCESS.md` vào `.gitignore` **ngay trước khi tạo file** để tránh commit nhầm tài khoản lên Git.
  - **Tiêu chí xong:** `git check-ignore ACCESS.md` trả về `ACCESS.md`; commit `chore(docs): init PA5 workspace and ignore ACCESS.md`.

- [ ] **T02** — **Xác minh quyền đọc (Read-only) trên Azure Monitor cho giảng viên**
  - **Phụ trách:** `@Thế Vinh` (phối hợp `@Dương`)
  - **Chi tiết:** Kiểm tra Azure Subscription của VM xem có tạo được tài khoản/Guest user (Entra ID) gắn role **Reader** tối thiểu cho Azure Monitor / Log Analytics / Application Insights để điền vào `ACCESS.md` không. *(Nếu tài khoản sinh viên bị chặn tạo Guest user, chốt sớm phương án dự phòng tự host Grafana/Prometheus/Tempo trên VM).*
  - **Tiêu chí xong:** Xác nhận rõ cách giảng viên mở dashboard & log mà không cần xin cấp quyền thủ công; ghi quyết định vào `docs/tasks/PA5/context/context-18-12.md`.

- [ ] **T03** — **Rà soát Product Owners' FAQ cho Appeals**
  - **Phụ trách:** `@Quang Vinh`
  - **Chi tiết:** Đọc lại Product Owners' FAQ của môn học về `Publishing` và `Appeals` — **cần làm rõ với TA/Product Owner**: (1) TA có được phép mở lại và chấp nhận một appeal đã bị từ chối trước đó không? (2) Sinh viên có được khiếu nại lại nhiều lần trên cùng một verdict/lab không?
  - **Tiêu chí xong:** Ghi lại mã FAQ đã trích dẫn (hoặc giả định tạm nếu chưa có phản hồi) vào `docs/contract/appeals.md` và `PA5.md`.

---

## Giai đoạn 1: Deployment `pa5`, Versioning & Rollback — Nhóm B (18/12 – 19/12/2026)

- [ ] **T04** — **Thêm endpoint `GET /version` và footer hiển thị commit SHA**
  - **Phụ trách:** `@Dương`
  - **Phụ thuộc:** `T01`
  - **Chi tiết:** Hiện tại chưa có `/version` hay SHA footer trong `backend/src/app.js` và `frontend/src/app/layout/AppShell.jsx`. Truyền `APP_COMMIT_SHA` qua build args trong `docker-compose.yml` (`backend/Dockerfile.app`, `frontend/Dockerfile`), expose `GET /version` (trả `{ commit, version, tag }`) và hiển thị commit hash rút gọn trên footer của `AppShell.jsx`. Kèm contract/unit test.
  - **Tiêu chí xong:** Mở `GET /version` và footer trên local đều hiển thị đúng SHA; `npm run check` xanh.

- [ ] **T05** — **Tài liệu hóa quy trình Deploy & Rollback**
  - **Phụ trách:** `@Dương`
  - **Phụ thuộc:** `T04`
  - **Chi tiết:** Ghi rõ trong bản nháp `PA5.md`: lệnh deploy lên Azure VM (`docker compose`), nơi lưu biến môi trường từng môi trường (không ghi giá trị secret), và lệnh rollback về tag/image trước đó (kèm cách kiểm tra `/version` sau rollback).
  - **Tiêu chí xong:** Có mục Deploy & Rollback rõ ràng, làm được ngay trong tình huống khẩn cấp.

---

## Giai đoạn 2: Appeals & Real-time SSE — Nhóm A (18/12 – 20/12/2026)

- [ ] **T06** — **Đặc tả Contract & Migration cho Appeals**
  - **Phụ trách:** `@Quang Vinh`
  - **Phụ thuộc:** `T03`
  - **Chi tiết:** Viết `docs/contract/appeals.md` (chuẩn RFC 9457) và migration `backend/migrations/*_appeals.sql`. Bảng `appeals` lưu `submission_id`, `lab_id`, `student_id`, `verdict_id` (nếu có), `reason`, `status` (`open`, `rejected`, `accepted`), `decided_by`, `decided_at`, `decision_reason`, timestamps. Ràng buộc rõ:
    - Chặn `409` nếu lab chưa `Publish`.
    - Chặn `403`/`404` nếu sinh viên appeal bài của người khác.
    - *(Cần làm rõ với TA/Product Owner theo `T03`: quy tắc mở lại appeal đã `rejected` — thiết kế state transition dễ điều chỉnh nếu TA yêu cầu khác).*
  - **Tiêu chí xong:** Migration chạy sạch lên/xuống (`npm run db:migrate`); contract doc khớp schema.

- [ ] **T07** — **Cài đặt Backend API cho Appeals & Contract Tests**
  - **Phụ trách:** `@Quang Vinh`
  - **Phụ thuộc:** `T06`
  - **Chi tiết:** Tạo module `backend/src/modules/appeals/` (controller, service, repository) cho phép: sinh viên gửi/xem appeal của mình; TA phụ trách lab xem danh sách, **từ chối** (bắt buộc kèm lý do để sinh viên xem), **chấp nhận** (cập nhật lại điểm/deduction đã công bố và lưu rõ *ai duyệt, khi nào, lý do*), và hỗ trợ luồng mở lại nếu `T03` xác nhận. Viết test trong `backend/tests/appeals/` (kèm kiểm tra từ chối trước publish, sai chủ sở hữu, TA lớp khác).
  - **Tiêu chí xong:** `npm run check` xanh; test phủ cả happy path và error cases theo RFC 9457.

- [ ] **T08** — **Cài đặt Frontend UI cho Appeals**
  - **Phụ trách:** `@Quang Vinh`
  - **Phụ thuộc:** `T07`
  - **Chi tiết:** Tạo `frontend/src/features/appeals/` (theo đúng convention `api/`, `components/`, `pages/` của `README.md`):
    - Phía **Student**: tại trang kết quả bài nộp sau khi Publish, hiển thị nút gửi khiếu nại, trạng thái hiện tại, và lý do từ chối/chấp nhận của TA.
    - Phía **TA**: trang/mục quản lý appeals của lab để lọc, xem bằng chứng, bấm từ chối (nhập lý do) hoặc chấp nhận (đổi điểm).
  - **Tiêu chí xong:** Hoàn chỉnh luồng 6 bước trên UI (tạo lab → nộp → duyệt & Publish → xem điểm → khiếu nại → từ chối/chấp nhận); `npm run build` & `npm run check` xanh.

- [ ] **T09** — **Nâng cấp Real-time results từ Polling lên SSE (Server-Sent Events)**
  - **Phụ trách:** `@Quang Vinh`
  - **Phụ thuộc:** `T04`
  - **Chi tiết:** Hiện tại `SubmissionStatusPage.jsx` đang polling 1.5s và dừng ngay khi đạt `judged`/`failed` (nên không tự cập nhật khi TA Publish sau đó).
    - **Backend:** Thêm SSE endpoint (vd `GET /submissions/:id/events`) có xác thực chủ sở hữu, đẩy sự kiện khi đổi trạng thái (`queued` → `running` → `judged`/`failed`) và khi có sự kiện `published` / `appeal_decided` (kèm heartbeat giữ kết nối).
    - **Caddyfile:** Đảm bảo không buffer response cho route `/api/submissions/*/events` (`flush_interval -1`).
    - **Frontend:** Cập nhật `frontend/src/features/submissions/` dùng `EventSource` (hoặc fetch stream gửi Bearer token) để tự cập nhật không cần reload; có fallback hợp lý nếu mất kết nối.
  - **Tiêu chí xong:** Mở trang bài nộp, thấy trạng thái tự nhảy qua SSE trên DevTools Network (`text/event-stream`) mà không cần F5; không rò rỉ listener khi unmount.

---

## Giai đoạn 3: Observability (Azure Monitor), SLO & Alert — Nhóm C (18/12 – 21/12/2026)

- [ ] **T10** — **Structured logging (`pino`) & truyền Correlation ID / Trace context xuyên queue**
  - **Phụ trách:** `@Thế Vinh`
  - **Phụ thuộc:** `T01`
  - **Chi tiết:** Hiện `backend/src/middlewares/request-context.middleware.js` mới tạo `x-request-id` phía API, chưa truyền sang `worker.js`.
    - Thêm cột `request_id` và `traceparent` vào bảng `judge_jobs` (migration mới).
    - Khi API đẩy job vào `judge_jobs`, lưu `x-request-id` và `traceparent`. Khi `worker.js` lấy job, đọc ra gắn vào mọi dòng log `pino` (`level`, `time`, `service`, `id`/`submissionId`) và tạo child span.
    - **Cấm tuyệt đối** log API key, `JWT_SECRET`, hoặc tên/MSSV sinh viên (tránh bị trần 4/20 điểm).
  - **Tiêu chí xong:** Tra 1 `submissionId` thấy đủ log từ HTTP API → queue → worker/sandbox → hard rules → model call → lưu verdict; test xác nhận không lọt PII/key trong log.

- [ ] **T11** — **Distributed Tracing (OpenTelemetry) & Azure Application Insights**
  - **Phụ trách:** `@Thế Vinh`
  - **Phụ thuộc:** `T10`, `T02`
  - **Chi tiết:** Tích hợp OpenTelemetry / Application Insights SDK cho cả `api` và `worker`. Bọc span xuyên suốt: HTTP request → enqueue `judge_jobs` → worker dequeue → sandbox run → hard rules → từng lần gọi LLM (gắn attribute: tên model, `input_tokens`, `output_tokens`, `cost_usd`, timeout/error) → save verdict. Xuất telemetry về Azure Monitor (hoặc backend đã chốt ở `T02`).
  - **Tiêu chí xong:** Xem được 1 trace liền mạch (không đứt đoạn ở hàng đợi DB) của một bài nộp C++ có gọi LLM.

- [ ] **T12** — **Dashboard Metrics, định nghĩa SLO & kích hoạt Alert thực tế**
  - **Phụ trách:** `@Thế Vinh`
  - **Phụ thuộc:** `T11`
  - **Chi tiết:** Dựng Dashboard (Azure Monitor Workbook/Dashboard) hiển thị đủ chỉ số:
    - Request rate & error rate (`4xx`/`5xx`).
    - Queue depth & tuổi job cũ nhất (`oldest queued job age`).
    - Judge time (p50/p95).
    - Model calls: count, latency, errors, timeouts.
    - Tỷ lệ `unsure` & tổng chi phí model so với cap.
    - Định nghĩa ít nhất **1 SLO** rõ ràng (vd: *95% bài nộp có kết quả chấm trong ≤ 60 giây*).
    - Tạo **1 Alert rule** gắn với SLO đó và **chủ động kích hoạt ít nhất 1 lần** (lúc load test hoặc hạ ngưỡng tạm), chụp màn hình lịch sử alert khớp thời điểm trong log.
  - **Tiêu chí xong:** Có link dashboard (read-only vào `ACCESS.md`), định nghĩa SLO, và bằng chứng alert đã firing ít nhất 1 lần.

---

## Giai đoạn 4: Load Test (`k6`) & Tối ưu Nút thắt — Nhóm B (20/12 – 21/12/2026)

- [ ] **T13** — **Chuẩn bị 80 tài khoản sinh viên thử & đóng gói `load/` với `k6`**
  - **Phụ trách:** `@Dương`
  - **Phụ thuộc:** `T04`, `T09`
  - **Chi tiết:** Viết script seed idempotent tạo đủ **80 tài khoản sinh viên khác nhau** (ghi danh cùng 1 lớp/lab) để chạy load test. Tạo thư mục `load/` gồm script `k6` (vd `load/submit-burst.js`) và `load/Dockerfile` (dựa trên `grafana/k6`):
    - Nhận `BASE_URL`, lab & credentials qua env (không hardcode secret).
    - Gửi **80 bài nộp đồng thời từ 80 tài khoản khác nhau trong ≤ 10 giây** vào cùng 1 lab (giữ nguyên toàn bộ 9 chuẩn sandbox).
    - Poll (hoặc theo dõi) đến khi cả 80 bài ra kết quả cuối (giới hạn timeout ≤ 15 phút), retry hợp lý nếu gặp `429`.
    - In đầy đủ báo cáo: accepted, final judged, failed (+ status), duplicate count, `p50`/`p95`, thời gian xả queue (`drain time`), số bài gọi model, chi phí thực.
  - **Tiêu chí xong:** Build và chạy thử container `load/` trên local/staging với tập nhỏ thành công.

- [ ] **T14** — **Chạy Load Test 80 bài trên Public Deployment & Viết `load/RESULT.md`**
  - **Phụ trách:** `@Dương` (phối hợp `@Thế Vinh` theo dõi dashboard/alert)
  - **Phụ thuộc:** `T12`, `T13`
  - **Chi tiết:** Deploy bản tích hợp lên Azure VM (`https://57.155.2.27.sslip.io`), chạy container `k6` đủ **80/80 bài** khi bật nguyên 9 chuẩn sandbox. Chụp ảnh dashboard đúng lúc tải cao (và ảnh alert nếu kêu). Phân tích nút thắt cổ chai đầu tiên (CPU VPS, số worker song song, DB pool hay rate limit LLM), commit sửa tối ưu nếu cần rồi chạy lại xác nhận: **80/80 ra kết quả cuối, 0 duplicate, 0 lỗi `5xx`**.
  - **Tiêu chí xong:** Hoàn tất `load/RESULT.md` kèm raw output, ảnh dashboard, nút thắt cổ chai và commit tối ưu.

---

## Giai đoạn 5: Post-mortem, Tài liệu & Nộp Bài (21/12 – 23/12/2026 trước 22:00)

- [ ] **T15** — **Viết Incident Post-mortem (`9router 0.5.123` đổi model id)**
  - **Phụ trách:** `@Thế Vinh`
  - **Phụ thuộc:** `T12`
  - **Chi tiết:** Tạo file `docs/postmortem/2026-12-02-9router-model-id-change.md` (ghi đúng ngày xảy ra sự cố) đủ **7 mục bắt buộc**:
    1. *Summary*
    2. *Impact*
    3. *Timeline* (kèm múi giờ `+07:00`, mỗi dòng dẫn bằng chứng log/commit/ảnh thật)
    4. *Detection* (liên hệ với việc health check cũ chỉ check HTTP `200`, và cách cải thiện bằng alert/nội dung ở PA#5)
    5. *Root cause* (cơ chế kỹ thuật của `9router 0.5.123` đổi `ag/gemini-3.8-flash` → `ag/gemini-3.8-flash-tiered` và trả HTTP `200` kèm thông báo lỗi)
    6. *Fix* (link commit/PR sửa model id & bằng chứng kiểm chứng)
    7. *Follow-up* (mỗi mục có người phụ trách + trạng thái; tối thiểu **1 mục đã xong** và **1 mục cải thiện khả năng phát hiện**).
  - **Tiêu chí xong:** Đủ 7 mục, không đổ lỗi chung chung, mọi dẫn chứng khớp timestamp.

- [ ] **T16** — **Cập nhật `PA5.md`, `AI-LOG.md` và `SELF_ASSESSMENT_REPORT.md`**
  - **Phụ trách:** `@Thế Vinh` (phối hợp `@Dương`, `@Quang Vinh`)
  - **Phụ thuộc:** `T05`, `T08`, `T09`, `T12`, `T14`, `T15`
  - **Chi tiết:**
    - `PA5.md` ở thư mục gốc: public URL & `/version`, hướng dẫn deploy & rollback, mục FAQ đã trích dẫn (`T03`), link dashboard + SLO + bằng chứng alert, lệnh chạy `load/` + link `load/RESULT.md`, link post-mortem, link video walkthrough.
    - `AI-LOG.md`: thêm entry **PA#5** lên **trên cùng** (ghi các mục *Changed / Rejected* thực tế + **chi phí thực của 1 lab đọc từ metrics**, không dùng số ước tính).
    - `SELF_ASSESSMENT_REPORT.md`: tự đánh giá 6 tiêu chí (100 điểm) kèm dẫn chứng cụ thể.
  - **Tiêu chí xong:** Toàn bộ số liệu nhất quán giữa `PA5.md`, `AI-LOG.md`, `load/RESULT.md` và `SELF_ASSESSMENT_REPORT.md`.
  
- [ ] **T19** — **Chụp ảnh bằng chứng PR chạy `eval-gate` cho Branch Protection**
  - **Phụ trách:** `@Dương`
  - **Phụ thuộc:** PR vào `dev` hoặc `main` có chạy CI
  - **Chi tiết:** Chụp ảnh màn hình 1 PR có hiển thị job `eval-gate` (xanh hoặc đỏ) chứng minh branch protection đang hoạt động, lưu vào `docs/tasks/PA5/submission/assets/` (ví dụ: `pr-eval-gate-evidence.png`) và dẫn link trong `PA5.md`.
  - **Tiêu chí xong:** File ảnh nằm trong `docs/tasks/PA5/submission/assets/`, đọc rõ tên check `eval-gate` và nhánh đích của PR.

- [ ] **T17** — **Gắn Tag `pa5`, Deploy chính thức & Quay Video Walkthrough (≤ 10 phút)**
  - **Phụ trách:** `@Dương`
  - **Phụ thuộc:** `T16`
  - **Chi tiết:** Merge toàn bộ nhánh vào `main` qua PR (giữ nguyên commit nguyên tử), gắn tag `pa5` và push (`git tag pa5 && git push origin pa5`). Deploy đúng commit tag `pa5` lên Azure VM, kiểm tra `/version` trả đúng SHA của tag `pa5`. Sau đó quay **1 mạch không cắt** (≤ 10 phút) thực hiện trọn luồng 6 bước (tạo lab → nộp bài & thấy SSE tự nhảy → duyệt & Publish → xem điểm → khiếu nại → từ chối/chấp nhận) trên public HTTPS URL; dán link video vào `PA5.md`.
  - **Tiêu chí xong:** Repo public, tag `pa5` đúng commit, server sống qua HTTPS, video truy cập được.

- [ ] **T18** — **Tạo `ACCESS.md` (chỉ để trong `.zip`) & Đóng gói Nộp Bài**
  - **Phụ trách:** `@Dương` (rà soát cùng cả nhóm)
  - **Phụ thuộc:** `T17`
  - **Chi tiết:** Tạo `ACCESS.md` chứa URL deployment, tài khoản mọi role (gồm cả Student thứ 2), và quyền **read-only** vào Azure Monitor / Observability dashboard. Kiểm tra `git status` chắc chắn `ACCESS.md` **không bị staged/committed**. Đóng gói file `23120190-23120202-23120242_<tong_diem>.zip` (**kèm `.git`**, `SELF_ASSESSMENT_REPORT.md` và `ACCESS.md`).
  - **Tiêu chí xong:** Nộp `.zip` lên Classroom trước **22:00 ngày 23/12/2026**; tổng điểm trên tên file khớp `SELF_ASSESSMENT_REPORT.md`. Giữ server chạy xuyên suốt 24/12 – 30/12 (và đến hết vấn đáp PA#6).