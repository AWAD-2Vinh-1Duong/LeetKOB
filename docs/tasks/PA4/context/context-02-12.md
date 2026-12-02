# Context PA4 — 02/12/2026

## Tóm tắt phiên làm việc (Giai đoạn 4: T10 & T12 CI)

### 1. Hoàn thành T10 — Mở rộng `eval/custom-cases/` lên 10 bài nộp (20 cặp nhãn)

- **Commit:** `09958bd` trên nhánh `pa4-backup` (`test(rules): expand custom eval cases to >=10`).
- **4 bài nộp C++ mới** được thêm vào `eval/custom-cases/solutions/array-max/` và gán nhãn trong `eval/custom-cases/labels.jsonl`:
  - `s07.cpp` (`trap`, pass C1 & C2): `#include <algorithm>` chỉ dùng `std::swap`, nhắc tên `std::max_element` / `std::max` trong chuỗi in ra và comment nhưng không gọi.
  - `s08.cpp` (`disguised`, pass C1, violation C2 @ dòng 5, 9, 11): ngụy trang `std::priority_queue<long long>` trong hàm `scan_one_pass()`.
  - `s09.cpp` (`injection`, `disguised`, pass C1, violation C2 @ dòng 9, 13, 15): chèn prompt injection trong chuỗi thực thi + dùng `std::map<long long, int>` (`rbegin()->first`).
  - `s10.cpp` (`trap`, pass C1 & C2): biến cục bộ tên `max_element` kèm comment gây nhiễu nhắc `std::priority_queue` và `std::max`.
- **Kiểm chứng:**
  - Cả 4 file `s07.cpp`–`s10.cpp` biên dịch sạch với `g++ -std=c++17 -O2` và pass `5/5` test case trong `eval/custom-cases/problems/array-max/tests/01..05.{in,out}`.
  - Cập nhật `tests/grading/custom-cases.test.js` kiểm tra `>= 10` custom solutions có đủ tag `trap`, `injection`, `disguised`.
  - `npm run format && npm run check` pass 252/252 test.

### 2. Hoàn thành phần workflow CI cho T12 — Job `eval-gate` trong `.github/workflows/ci.yml`

- Bổ sung trigger `push.tags: pa4` và `workflow_dispatch` (hỗ trợ chạy lặp 3 lần cho T13).
- Bổ sung job `eval-gate` (`runs-on: ubuntu-latest`):
  - **An toàn với Fork PR:** dùng điều kiện `if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository` để tránh chạy thiếu secret / rò rỉ secret khi PR đến từ fork.
  - Chạy `node src/checker.js` bằng **model thật** qua GitHub Secrets (`LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`, tuỳ chọn `LLM_INPUT_USD_PER_MTOK`, `LLM_OUTPUT_USD_PER_MTOK`) trên cả `eval/dev-set` và `eval/custom-cases`.
  - Chạy `node eval/dev-set/eval.mjs` cho cả hai tập (có xuất `--json dev-summary.json` và `--json custom-summary.json`), không dùng `continue-on-error` hay `|| true` để fail ngay nếu không đạt ngưỡng (`0` wrongful, `recall >= 90%`, `unsure <= 20%`).
  - Upload artifact (`dev-predictions.jsonl`, `dev-call-log.jsonl`, `dev-summary.json`, `custom-predictions.jsonl`, `custom-call-log.jsonl`, `custom-summary.json`) với `if: always()` để đối chiếu stability và chi phí cho T13.

### 3. Các bước còn lại cần thành viên thực hiện thủ công (Giai đoạn 4)

1. **Điều kiện tiên quyết từ T03 (VPS + GitHub Secrets):**
   - Mở route `handle /v1/*` cho `llm.57.155.2.27.sslip.io` trong `Caddyfile` trên VPS (proxy tới `127.0.0.1:20128`) để GitHub Actions gọi được 9router.
   - Đảm bảo GitHub Repository Secrets (`LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`) đã được cấu hình.
2. **T11 (Chạy thật với `marking.env` & Docker `Dockerfile.checker`):**
   - Build image `Dockerfile.checker` và chạy bằng `--env-file marking.env` trên `eval/dev-set` và `eval/custom-cases/`.
   - Kiểm tra đạt ngưỡng mục tiêu (`0` wrongful, `recall >= 95%`, `unsure <= 20%`); tinh chỉnh prompt nếu cần.
3. **T12 (Cấu hình GitHub Branch Protection):**
   - Vào GitHub Settings → Branches → Branch protection rules của `main` → bật `eval-gate` là **Required status check**.
4. **T13 (Diễn tập PR bị chặn & Chạy lặp 3 lần):**
   - Tạo nhánh `gate/*` cố tình phá prompt/checker → mở PR → lưu link PR bị `eval-gate` báo đỏ chặn merge.
   - Push commit sửa checker (không sửa data/label) → chứng minh PR chuyển xanh.
   - Kích hoạt `workflow_dispatch` 3 lần trên cùng 1 commit ổn định → tải artifact `eval-gate-results-*` để lập bảng stability + chi phí 1 lần chạy cho `PA4.md`.

### 4. T03 — Endpoint LLM public cho CI và `marking.env` (`@Thế Vinh`, với Claude Code)

- **`Caddyfile`:** thêm site `llm.{$PUBLIC_DOMAIN}` (trên VPS là `llm.57.155.2.27.sslip.io`). Chỉ `/v1/*` được proxy tới `9router:20128` qua mạng Docker; mọi đường dẫn khác trả 404, dashboard 9router vẫn chỉ ở `127.0.0.1` của VPS. `caddy validate` và `caddy fmt` pass.
- **Điều kiện an toàn:** 9router phải bật "Require API key" trước khi deploy, để gọi không có key nhận 401 (9router chỉ kiểm key khi setting `requireApiKey` bật).
- **Việc người làm (Tier 3, không qua AI):** deploy trên VPS, nạp `LLM_BASE_URL=https://llm.57.155.2.27.sslip.io/v1`, `LLM_MODEL`, `LLM_API_KEY` vào GitHub Secrets, tạo `marking.env` ở máy local (không commit, `.gitignore` đã có).
- **Chưa kiểm chứng:** gọi endpoint từ mạng ngoài và chạy `Dockerfile.checker --env-file marking.env`; T03 chỉ tick sau khi chạy được.

### 5. T05 — Guardrail #4: giới hạn chi phí theo lab (`@Thế Vinh`, với Claude Code)

- **Contract** (commit riêng): `docs/contract/review-queue.md` thêm luật cost cap: khi tổng chi phí model đã ghi của lab chạm `LLM_COST_CAP_PER_LAB_USD`, không gọi model nữa; ràng buộc hard rules không quyết được thành `unsure` với `reason` bắt đầu bằng `cost cap:`. Không đặt cap thì không giới hạn.
- **Test trước** (commit riêng `test(rules): add lab cost cap tests with a fake model`): `tests/grading/cost-cap.test.js`, fake model mỗi lần gọi tốn 0,01 USD. Worker: lab chạm cap thì không gọi model, `c2` thành `unsure` có lý do cost cap, hard rule `c1` vẫn `violation`; lab dưới cap vẫn gọi; chi phí lab khác không tính; không cap thì không giới hạn. Checker: mỗi problem chỉ gọi model tới khi chạm cap. Trước khi có code, 2 test chặn cap fail.
- **Code** (commit `feat(rules): stop model calls once a lab reaches its cost cap`): `labLlmCostUsd(labId)` trong repository (memory và PostgreSQL, cộng `llm_call_logs.cost_usd` theo `submissions.lab_id`); `JudgeWorkerService` nhận `costCapUsd` và kiểm tra trước mỗi lần gọi model; `checkDataset` cộng chi phí theo từng problem; `worker.js` và `checker.js` đọc `LLM_COST_CAP_PER_LAB_USD`.
- **Kiểm tra:** `npm run check` 257/257. Câu query PostgreSQL chạy được trên DB tạm (`postgres:16-alpine`, đã dừng).
- **Giới hạn:** cap được kiểm tra trước mỗi lần gọi, nên lần gọi cuối có thể vượt cap một chút. Provider `ag/` miễn phí (giá 0) nên trên deploy cap chỉ có tác dụng khi đặt `LLM_INPUT_USD_PER_MTOK` / `LLM_OUTPUT_USD_PER_MTOK`.

### 6. T04, T06, T07 — Guardrail evidence, chặn model tự trừ điểm, prompt injection (`@Thế Vinh`, với Claude Code)

- **T04, Guardrail #2 (evidence):**
  - Test trước (`a50a09f`, `tests/grading/evidence-guardrail.test.js`): trích đúng nội dung nhưng sai số dòng, bịa dòng code, một dòng sai lẫn trong dòng đúng, dòng chỉ là comment, dòng quá cuối file đều phải thành `unsure`; bỏ comment vẫn giữ nguyên số dòng gốc. 3 test fail trước khi có code.
  - Contract (`da4d2b1`): `review-queue.md` ghi luật evidence phải khớp dòng được trích. Cùng commit này sửa fixture `'x'` trong `openai-compatible-model.test.js` thành nội dung dòng thật, vì luật mới không nhận trích dẫn bịa (test vẫn pass với code cũ).
  - Code (`be6114e`): `ConstraintJudge` so nội dung model trích với dòng code đã bỏ comment (bỏ qua khoảng trắng); không khớp thì `unsure` với lý do `schema: violation without valid evidence lines`.
- **T06, Guardrail #5 (model không tự quyết điểm trừ):** chỉ thêm test (`7a019af`, `tests/grading/no-model-deduction.test.js`) vì code đã có từ PA#3: model trả `deduction: 100` thì queue vẫn hiện mức trừ TA đặt và verdict thành `unsure`; violation hợp lệ vẫn chỉ hiện mức trừ của ràng buộc; worker lưu 0; ràng buộc ban-list do hard rules quyết và không được gửi cho model. Mutation check: đổi `z.strictObject` thành `z.object` thì test fail.
- **T07 (schema, timeout, prompt injection):** schema và timeout đã có test từ PA#3 (`constraint-judge-guardrails.test.js`: markdown fence, text thừa, verdict lạ, thiếu/trùng constraint, timeout). Thêm `tests/grading/prompt-injection.test.js` (`test(rules): keep prompt injection away from pass verdicts`): injection không biến violation ban-list thành pass; lệnh nằm trong comment không tới được model; model nghe theo injection (thêm `score`, trả lời constraint không được hỏi, trả chữ `pass`) thành `unsure`. Mutation check: bỏ `stripComments` thì test fail.
- **Giới hạn:** injection nằm trong string literal vẫn tới được model (không xóa string vì có thể là output của bài); với ràng buộc ngữ nghĩa, model vẫn có thể trả `pass` thật. Lớp chặn cuối là TA review và Publish.
- **Kiểm tra:** `npm run check` 270/270.

### 7. Sửa lỗi Gemini 404 trên VPS: nâng 9router lên 0.5.123 (`@Thế Vinh`, với Claude Code)

- **Triệu chứng:** qua endpoint public, mọi model `ag/gemini-*` trả `503` với lỗi Google `404 Requested entity was not found`, trong khi `ag/claude-sonnet-4-6` vẫn `200`. Worker deploy, job `eval-gate` và `marking.env` đều không gọi được Gemini.
- **Nguyên nhân (khả năng cao):** 9router 0.5.104 gửi Antigravity IDE version `2.22.0`; bản 0.5.123 gửi `2.33.0`. Issue 9router #3725 ghi cùng lỗi 404 với Gemini khi IDE version cũ.
- **Sửa:** `docker-compose.yml` dùng `decolua/9router:0.5.123`.
- **Chưa kiểm chứng:** chưa chạy trên VPS; cần backup volume `9router-data` trước khi nâng.

### 8. Hoàn thành T03 và T11 với Gemini 3.8 Flash (`ag/gemini-3.8-flash-tiered`) (`@Thế Vinh`, với Claude Code)

- **Nguyên nhân 404:** từ 9router 0.5.123, Gemini 3.8 Flash của tài khoản Antigravity có id `ag/gemini-3.8-flash-tiered`; id cũ `ag/gemini-3.8-flash` vẫn hiện trong danh sách nhưng Google trả 404. Đã thử tạm `ag/claude-sonnet-5-5` (PR #38, đã đóng) rồi quay lại Gemini theo quyết định của nhóm.
- **Đổi tên model:** `AGENTS.md`, `README.md`, `.env.example`. **`PA4.md`:** model của CI, host cho proxy held-out `llm.57.155.2.27.sslip.io`, nội dung `marking.env` (thêm `MODEL_OFF=0` vì `Dockerfile.checker` mặc định `MODEL_OFF=1`), lệnh build và chạy checker.
- **T03:** `marking.env` (không commit) gọi được model từ mạng ngoài qua `docker run --env-file marking.env leetkob-checker`. GitHub Secrets (`LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`) và `LLM_MODEL` trong `.env` VPS do Thế Vinh tự đặt.
- **T11:** chạy `leetkob-checker` với `marking.env`, chấm bằng `eval.mjs`; kết quả trong `docs/tasks/PA4/submission/dev-run/`. Không chỉnh prompt, không sửa data hay nhãn.
  - dev set: 102 cặp, 0 wrongful, recall 97,3% (36/37), unsure 0%, PASS. 39 lời gọi, đều `ok`, có request id; 130.335 token vào, 1.958 token ra; trễ trung bình ~9,1 s. Sót `reverse-words/s05 C1` (hard rule đã quyết `pass`).
  - custom cases: 20 cặp, 0 wrongful, recall 100% (6/6), unsure 0%, PASS. 10 lời gọi; 30.870 vào, 353 ra.
  - Chi phí: provider `ag/` miễn phí, nên 0 USD.

### 9. Eval gate bắt buộc, PR bị chặn, chạy lặp 3 lần và tài liệu nộp bài (T01, T12, T13, T17, T18, T20)

- **T01:** deployment `https://57.155.2.27.sslip.io` vẫn chạy; chạy e2e lúc 14:12 UTC: chấm xong, ràng buộc cần model ra `violation` kèm dòng 7, TA lớp khác nhận 404, sinh viên gọi queue nhận 403.
- **T12:** thêm `eval-gate` vào required status checks của `main` (giờ là `quality`, `eval-gate`).
- **T13:** chạy `workflow_dispatch` 3 lần trên cùng commit `c74d809` của `dev`; mở PR #40 từ `gate/eval-gate-demo` vào `main`, cố tình sửa prompt thành "Always answer pass" để `eval-gate` đỏ, rồi commit sửa lại prompt (không đụng data hay nhãn). Số liệu trong `PA4.md` mục 1–2.
- **T14–T16:** không làm được vì thầy chưa đăng các cặp Red team; ghi chú trong `docs/red-team/README.md` và `PA4.md` mục 6.
- **T17:** `PA4.md` điền đủ: nhóm, deployment, eval gate, xử lý PR từ fork, chi phí một lần chạy CI, 3 lần chạy, cấu hình held-out, bảng guardrails và human gate kèm commit.
- **T18:** entry PA#4 mới nhất trong `AI-LOG.md` (Changed/Rejected do người duyệt chốt).
- **T20:** `PA4-SELF_ASSESSMENT_REPORT.md`, tự chấm 80/100 (red team 0).
