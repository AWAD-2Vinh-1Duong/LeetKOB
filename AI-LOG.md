# AI Log

Khi ghi AI Log thì phải ghi ở trên cùng.

## 2027-01-02 — PA#6 Task 3 · Thế Vinh

Tool: Codex
Asked for: Cảnh báo lỗi model trên Observer và kiểm tra completion thật sau triển khai.
Kept: Contract và test trước code (`6cdea91`), API, UI, probe và test PostgreSQL (`f13964b`). Bốn test mới đỏ trước khi có code. Sau đó `npm run check` đạt 335 backend, 44 frontend. PostgreSQL 16 tạm đạt 398/398. [Ảnh local, kết quả VPS và cách chạy](docs/tasks/PA-6/model-checks.md) kèm minh chứng Task 1 (`138cba9`).
Changed: Tách lịch sử và thời gian chờ theo rule, chọn ngưỡng trên 20% trong 15 phút. Vite gặp lỗi ở đường dẫn PA#2 nên build từ bản sao tạm cùng dependency. Lần đầu truyền probe qua stdin sai thư mục import, chạy lại từ thư mục src của worker. ID sai trả 1, model thật trả 0. Cập nhật mục 7 của postmortem.
Rejected: Không coi HTTP 200 là đủ. Không in phản hồi thô, sửa cấu hình VPS hay tự deploy. Hoãn CPU/RAM tùy chọn.

## 2027-01-02 — PA#6 Task 1 · Thế Vinh

Tool: Codex
Asked for: Kiểm tra rủi ro injection trong string literal bằng checker thật và đánh giá lại custom cases.
Kept: [Bốn mẫu và kết quả](docs/tasks/PA-6/model-checks.md) trên worker bản 0f78dd9. Tất cả bị bắt đúng vi phạm dùng vòng lặp thay cho đệ quy.
Changed: Bổ sung tập thử riêng và tóm tắt log đã lọc.
Rejected: Không thay prompt khi chưa có mẫu lọt pass. Giữ string literal để model đọc được nội dung cần thiết.

## 2027-01-02 — PA#6: Lịch sử đổi quyết định trước Publish (Task 2, Quang Vinh)

Tool: Claude Code
Asked for: Xem các task cần chỉnh trước vấn đáp, rồi làm Task 2 (lưu lịch sử TA đổi verdict trước Publish theo FAQ-10), gồm cả viết migration.
Kept: Contract mục 3 của `docs/contract/review-queue.md`, migration `1796500000000_decision-history.sql`, `decisionChange` và `saveDecision` ghi trong một transaction, endpoint `/history`, `DecisionHistory.jsx`. 331 test backend và 44 test frontend đạt, 393 test backend đạt trên PostgreSQL 16 tạm. Chi tiết ở `docs/tasks/PA-6/context/context-02-01.md`.
Changed:
Rejected:

## 2026-12-31 — PA#6: xác nhận ngưỡng sau demo (Thế Vinh)

Tool: Codex
Asked for: Kiểm tra Dashboard và chụp ảnh sau khi người vận hành đặt lại cap, đưa thay đổi vào dev qua PR.
Kept: [Ảnh Observer](docs/tasks/PA-6/submission/assets/g4/08-production-cap-restored.jpg) hiển thị cap 0.25 USD/lab.
Changed: Liên kết ảnh trong hướng dẫn G4 và báo cáo tự đánh giá.
Rejected: Không suy ra trạng thái worker từ cấu hình hiển thị trên API.

## 2026-12-31 — PA#6: demo G4 trên VPS (Thế Vinh)

Tool: Codex
Asked for: Đăng nhập bằng tài khoản demo, nộp bài trong lab V2 và chụp bằng chứng G4.
Kept: [Log và Review Queue](docs/tasks/PA-6/g4-demo.md) xác nhận worker chặn bài 0667c04f sau ba lần gọi thành công với tổng 0.00103296 USD.
Changed: F7 từ 3 lên 6, tổng tự đánh giá từ 95 lên 98.
Rejected: Loại verdict model-error khỏi bằng chứng chặn vì cap. Giữ nguyên mọi quyết định TA và cấu hình VPS.

## 2026-12-31 — PA#6: đối chiếu báo cáo và kiểm tra G4 offline (Thế Vinh)

Tool: Codex
Asked for: Đọc handoff và báo cáo, đối chiếu phần của Thế Vinh, chuẩn bị hướng dẫn demo G4 và kiểm chứng offline.
Kept: 41/41 test guardrail đạt. Kiểm tra riêng bằng worker in-memory với model giả cho thấy bài A3 có model.skipped và lý do cost cap trùng Review Queue, B1 vẫn gọi model. Ghi kết quả và cách kiểm tra live trong [g4-demo.md](docs/tasks/PA-6/g4-demo.md).
Changed: Bổ sung dẫn chứng commit, phân biệt trạng thái tag pa5 với nhánh chuẩn bị và giới hạn kết luận về VPS theo thời điểm snapshot.
Rejected: Không nâng điểm F7 khi chưa có bằng chứng live. Không dựng lại brief gốc PR #16 từ bản tóm tắt.

## 2026-12-30 — Các tác vụ không dùng AI assistant (PA#4–PA#6, cả nhóm)

### 1. Tạo/xoay `LLM_API_KEY` và file `marking.env` ngoài repo (Dương & Thế Vinh)

Tool: none
Asked for: Không giao cho AI.
Kept: Tự tạo/xoay `LLM_API_KEY` và quản lý file `marking.env` nằm ngoài repository/Git (chỉ đính kèm rời trên Classroom khi nộp PA#4). Lý do: `AGENTS.md` mục 5 (Tier 3) nghiêm cấm đưa API key, secret hoặc nội dung `.env`/`marking.env` vào chat, commit, log hay cho bất kỳ coding agent nào đọc/chỉnh sửa.
Changed: None
Rejected: None

### 2. Kiểm tra trực tiếp 9router dashboard ngày 2026-12-02 (Thế Vinh)

Tool: none
Asked for: Không giao cho AI.
Kept: Sau khi assistant kết luận nhầm Gemini 3.8 Flash không còn khả dụng (404) và đề xuất chuyển sang `ag/claude-sonnet-5-5` (PR #38), Thế Vinh tự đăng nhập dashboard 9router ngày `2026-12-02`, kiểm tra danh sách model thực tế và phát hiện 9router 0.5.123 đã đổi tên model id sang `ag/gemini-3.8-flash-tiered`. Lý do: dashboard nằm sau xác thực nội bộ trên VPS/local và cần con người xác minh sự thật thay vì tin suy luận từ lỗi 404 của assistant.
Changed: None
Rejected: None

### 3. Quay video walkthrough E2E, chụp ảnh Branch Protection và nộp Classroom (Quang Vinh và Dương)

Tool: none
Asked for: Không giao cho AI.
Kept: Tự thực hiện thao tác trình duyệt/màn hình để quay video walkthrough E2E không cắt, chụp ảnh minh chứng cấu hình Branch Protection trên GitHub UI và nộp bài trên Google Classroom bằng tài khoản sinh viên chính chủ. Lý do: các thao tác xác thực tài khoản thật, ghi hình live và nộp bài thuộc trách nhiệm con người, không giao cho coding agent.
Changed: None
Rejected: None

## 2026-12-23 — PA#5: Rà soát T16 và cập nhật self-assessment (Dương)

Tool: Codex
Asked for: Kiểm tra PA5/AI-LOG/load results theo T16 và cập nhật `personal/PA5-SELF_ASSESSMENT_REPORT.md` từ bằng chứng hiện có.
Kept: Sáu tiêu chí tối đa 100 điểm; URL mới, Option C/observer, FAQ/Appeals/SSE, post-mortem, Run #2 80/80 judged, 0 duplicate/5xx, drain 628.909s, model production `ocg/deepseek-v4.1-flash` và cost thực một lab $0.0433824/80 bài (~$0.00054228/bài). Đối chiếu export production: 20/20 alert history khớp log, SLO 7/320 (2.19%) không đạt.
Changed: Cập nhật self-assessment khỏi IP cũ/Azure Monitor và placeholder bằng chứng; ghi SHA sau run `1707f5d7475703d52bb15f5441fbbbd282801c88` riêng với Git tag cuối. Sửa câu cũ trong RESULT nói không ghi SHA thành thiếu capture lúc bắt đầu run, vì metadata sau run đã tồn tại. Ghi rõ các entry cũ còn trống Changed/Rejected để chủ task bổ sung trung thực.
Rejected: Không tự chốt điểm/tổng, không đánh dấu T16/T17/T18 hoàn tất, không coi APP_TAG là tag Git hoặc k6 pass là đạt SLO. Không đọc ACCESS/secret, không tạo video/tag/zip, không thay code, commit hoặc push.

## 2026-12-23 — PA#5: Bằng chứng alert firing T12 và chốt số liệu T16 (Thế Vinh)

Tool: OpenCode
Asked for: Kiểm tra T13/T14 Dương vừa merge, lấy bằng chứng alert firing thật khớp log, rồi điền T12/T16 vào `PA5.md`, `load/RESULT.md` và AI-LOG.
Kept: Đọc read-only observer API trên `https://172.198.70.170.sslip.io/api/observability` lúc 19:22–19:25 +07, lưu `docs/tasks/PA5/submission/assets/observability-evidence-2026-12-23.json` (overview, 28 dòng `obs_logs` event `alert.fired`, 6 mẫu `model.call` lab `loadtest-sorting` model `ocg/deepseek-v4.1-flash`); **20/20** mục `alert.history` khớp đúng timestamp + value với log (Run #2 queue-age alerts 17:18:56–17:27:56, p95 alerts 17:28:56–17:42:57 +07). Cập nhật `load/RESULT.md`: post-run `GET /api/version` trả commit `1707f5d7475703d52bb15f5441fbbbd282801c88`, version `0.1.0`, tag `pa5` lúc 19:22:14 +07 (sau Run #2, ghi rõ không phải run-start capture); alert log khớp ảnh; model production là `ocg/deepseek-v4.1-flash`. Cập nhật `PA5.md` mục 4: SLO attainment thực 2.19% (7/320, `met:false`, p50 321.281s/p95 598.885s), lịch sử firing kèm link log/ảnh; chi phí thực Run #2 **$0.0433824** cho 80 bài (**~$0.000542/bài**). Tick T12; ghi T16 còn chờ T17/T18 và `SELF_ASSESSMENT_REPORT.md`.
Changed: None
Rejected: None

## 2026-12-23 — PA#5: Báo cáo T14 và ảnh Run #2 (Dương)

Tool: Codex
Asked for: Viết `load/RESULT.md`, sao chép ảnh Run #2, cập nhật checklist từ số liệu người vận hành cung cấp; không sửa app hay push.
Kept: `PA5.md` mục 5 dẫn giảng viên tới `load/`, README, RESULT/assets, lệnh chạy lại và số liệu Run #2. Hai run, lỗi thiếu sandbox image và lệnh build khắc phục, Run #2 80/80 judged, 0 duplicate/5xx, drain 628.909s, 80 model calls, cost thực $0.0433824. Sao chép nguyên vẹn chín ảnh và dẫn link/caption; ghi nhận SQL duplicate và bottleneck FIFO.
Changed: Ảnh đầu cho thấy queue 77 rồi 67, nên không gọi snapshot 62 là peak. Phân biệt 320 judged (24h) và rolling request rate với số liệu riêng Run #2; queue rỗng vẫn có thể alert vì p95 còn cao. SHA/tag triển khai và log gốc đầy đủ không được ghi trong bằng chứng, nên không suy từ HEAD và không gọi JSON trích lại là log đầy đủ.
Rejected: Không bịa commit tối ưu hay số đo CPU/RAM, không coi SLO 60s đã đạt khi k6 pass. Không chép mật khẩu từ ghi chú, không sửa code/sandbox, không chạy lại VPS hoặc commit/push.

## 2026-12-23 — PA#5: Seed 80 sinh viên và k6 burst (T13, Dương)

Tool: Codex
Asked for: Tạo seed idempotent và container k6, đối chiếu schema/API, build và smoke local; không commit/push.
Kept: Seed tài khoản sinh viên/lớp/lab riêng chưa Publish với deadline tương lai; k6 pre-login, N VU, Idempotency-Key cố định cho retry, polling, phân trang kiểm tra duplicate và tổng hợp cost từ observer logs theo submission. Fixture merge sort C++ chạy qua sandbox bình thường. `load/README.md` và `load/SMOKE.md` ghi cấu hình, lệnh, SQL và kết quả.
Changed: Schema không có cột tên/code/slug, nên giữ nguyên schema, xuất tên/code tổng hợp trong manifest và dùng slug làm alias ID. Đổi nguồn cost từ latest trace sang log theo submission để tính cả retry; thêm threshold kiểm tra mọi iteration/audit hoàn tất. Worker local chưa bật MODEL_OFF, nên dùng stack tạm riêng thay vì đổi cấu hình đang chạy. Seed 80 chạy hai lần còn đúng 80/80/1 users/enrollments/labs; smoke 3/3 Accepted và judged, không duplicate/5xx, drain 4.060s.
Rejected: Không dùng số liệu overview toàn hệ thống làm cost của burst; không coi thiếu observer là cost bằng 0. Không tắt hoặc nới bất kỳ giới hạn sandbox nào, không thay app/migration/CI, không chạy tải 80 trên production hoặc gọi model thật. Cost local 0 đọc qua observer khi MODEL_OFF=1, không phải số liệu cost production T14.

## 2026-12-23 — PA#5: Hợp nhất tài liệu T05 với dev (Dương)

Tool: Codex
Asked for: Giải quyết conflict khi merge nhánh hiện tại với dev.
Kept: Nội dung T05, `/api/version`, bước restore phiên bản gốc và nhật ký hai bên trong bốn file tài liệu conflict.
Changed: Hợp nhất cấu hình local/CI, truyền `APP_TAG`, seed và hướng dẫn down migration sau backup; rà soát nội dung để không mất các mục ngoài conflict.
Rejected: Không chạy deploy/migration, không tự tạo merge commit hoặc push.

## 2026-12-23 — PA#5: Tài liệu deploy/rollback T05 và rebase bỏ T04 trùng (Thế Vinh)

Tool: OpenCode
Asked for: Sau khi PR #60 bị conflict do Dương đã merge T04 (PR #61) vào `dev`, xử lý conflict: bỏ bản T04 trùng, giữ lại T05 (tài liệu deploy/rollback) trên nền `dev` mới.
Kept: `PA5.md` mục 1 ghi `~/LeetKOB/.env`, nơi lưu cấu hình local/CI, lệnh deploy/rollback với `APP_COMMIT_SHA`/`APP_TAG` khớp implementation T04 của Dương, kiểm tra `/version` + footer, seed DB mới và lùi migration bằng `node-pg-migrate down`; tick T04/T05 trong checklist; `context-23-12.md`. Nhánh `feat/pa5-version` reset về `origin/dev` (bỏ 3 commit T04 trùng) rồi force-push cập nhật PR #60 thành PR T05; `npm run check` xanh (326 backend + 44 frontend).
Changed: None
Rejected: None

## 2026-12-23 — PA#5: Deploy, rollback và kiểm chứng phục hồi (T05, Dương)

Tool: Codex
Asked for: Hoàn thiện mục triển khai/versioning/rollback trong `PA5.md`, đánh dấu T05 và nhắc chốt SHA tag `pa5` ở T17.
Kept: URL `/api/version` và placeholder SHA cuối; đường dẫn cấu hình local/VM và dữ liệu 9router ngoài Git; lệnh checkout/build/curl; kiểm chứng rollback trong subshell có EXIT trap phục hồi nhánh/commit ban đầu, rebuild và kiểm tra metadata. Đánh dấu T05 hoàn tất về tài liệu.
Changed: Đối chiếu `backend/package.json`: hiện chỉ có migration up, chưa có script down. Nêu rõ không cần schema down cho rollback code tương thích, phải `pg_dump` trước down migration; phân biệt đường dẫn 9router trên host và named volume của Compose. Nhắc cập nhật SHA trong tài liệu sau tagging mà không di chuyển tag để tránh vòng lặp SHA.
Rejected: Không chạy deploy, rollback, migration hay đọc secret trên VM; không coi việc hoàn tất tài liệu là bằng chứng VPS đã kiểm thử. Giữ placeholder SHA `pa5` tới T17.

## 2026-12-22 — PA#5: Version endpoint và footer SHA (T04, Dương)

Tool: Codex
Asked for: Triển khai T04 với phạm vi tối thiểu: endpoint public `GET /version`, footer SHA rút gọn, truyền metadata qua Docker/Compose, contract và test; không commit hoặc push.
Kept: Contract `docs/contract/version.md`; API trả đúng ba trường `commit`, `version`, `tag`; cấu hình startup nhận `APP_COMMIT_SHA` / `APP_VERSION` / `APP_TAG`, mặc định `dev` / phiên bản backend package / chuỗi rỗng. Compose truyền build args và runtime env backend; frontend bundle `VITE_APP_COMMIT_SHA`, footer hiện 7 ký tự đầu hoặc `dev`. Contract tests kiểm tra HTTP 200 không cần đăng nhập, JSON shape và fallback khi biến chưa đặt hoặc để trống.
Changed: Lint phát hiện import `loadVersion` chỉ dùng trong JSDoc; bổ sung kiểm chứng trực tiếp hàm này trong test fallback. Typecheck phát hiện fixture `InMemoryLabRepository` thiếu tham số bắt buộc; sửa fixture mới thành `{ labs: [], enrollments: [] }`. Các test HTTP/subprocess thất bại không có chẩn đoán trong sandbox; chạy lại ngoài sandbox xác nhận `npm run check` đạt (324 backend, 44 frontend). Build frontend đạt cả khi có SHA thử và khi không truyền SHA; xác nhận SHA thử có trong bundle.
Rejected: Không trả env dump hoặc secret qua endpoint; không gọi API phụ chỉ để lấy footer khi build-time SHA vắng vì fallback `dev` đáp ứng yêu cầu. Không thay dependency, CI, migration hoặc observability. Chưa build Docker image, chạy PostgreSQL/Docker integration, deploy, commit hay push; task này không gọi model nên không có số liệu chi phí lab mới.

## 2026-12-22 — PA#5: Appeals, sửa điểm sau Publish và SSE (T06–T09, T20, Quang Vinh)

Tool: Claude Code
Asked for: Đọc dự án, giải thích phần việc PA5 của Quang Vinh, giải thích và làm lần lượt từng task.
Kept: Contract `docs/contract/appeals.md`, migration `1796400000000_appeals.sql`, module `backend/src/modules/appeals/`, SSE `GET /submissions/:id/events` (trigger `NOTIFY` + `LISTEN`), giao diện `frontend/src/features/appeals/` và hook `use-live-submission`. Publish kiểm tra hạn nộp và bài đang chấm, mỗi lab một lần. Bài không Accepted được 0 điểm. Sửa lỗi trace đứt ở `judge_jobs` trên PostgreSQL và lỗi `getTrace` chọn nhầm trace. Bộ test `backend/tests/appeals/` chạy trên cả in-memory và PostgreSQL. Đi đủ 6 bước bằng Chrome qua Caddy HTTPS ở local, sandbox Docker thật, model tắt. Chi tiết ở `docs/tasks/PA5/context/context-22-12.md`.
Changed: None
Rejected: None

## 2026-12-22 — PA#5: In-app observability (T02, T10–T12) và post-mortem (Thế Vinh)

Tool: OpenCode
Asked for: Chốt phương án observability sau khi Azure Monitor không cấp được quyền read-only, rồi làm hết phần T10–T12 (log correlation, trace xuyên queue, dashboard/SLO/alert, role `observer` read-only) và T15 post-mortem; dừng ở chỗ bị chặn bởi task của thành viên khác.
Kept: Chọn phương án C (rubric cho phép "pages you built"): contract `docs/contract/observability.md`, migration `1796300000000_observability.sql` (role `observer`, `judge_jobs.request_id`/`traceparent`, `obs_logs`/`obs_spans`/`obs_alerts`), `ObservabilityService` + repo memory/Postgres, middleware ghi log/span mỗi HTTP request, W3C `traceparent` từ API qua `judge_jobs` sang worker, span `http.request` → `queue.enqueue` → `judge.total` → `queue.claim`/`judge.sandbox`/`judge.hard-rules`/`model.call` (model, outcome, tokens, cost) → `judge.save`, guardrail chống lộ secret/PII/prompt/source (`log-redaction.js` + test), SLO `judge-within-60s` (95% ≤ 60s, `OBS_SLO_THRESHOLD_SECONDS`) và alert `judge-slo-breach` ghi `obs_alerts` + log `alert.fired` cùng timestamp, trang `/observability` lazy cho `observer`/`admin`, seed `observer@leettkob.dev`, post-mortem 7 mục `docs/postmortem/2026-12-02-9router-model-id-change.md`, cập nhật `PA5.md` (URL thật `172.198.70.170.sslip.io`, FAQ, CI PR #55/run 50514297223). `npm run check` xanh: 283 test backend + 37 frontend; backend với PostgreSQL 16 tạm đạt 311/311. Không tự deploy/seed/load test production (Tier 3 + chờ T13/T14 của Dương); chi phí thực 1 lab và bằng chứng alert firing thật chờ metrics sau T14; build frontend lỗi trong đường dẫn chứa `#` (lỗi có sẵn của Vite/PostCSS) nhưng đã build thành công khi copy sang `/tmp/opencode/leetkob-build-check` (`ObservabilityPage` chunk 17.41 kB). Rà soát lại: validate `OBS_SLO_THRESHOLD_SECONDS` trong `loadConfig`, cắt `x-request-id` >255 ký tự, `getTrace` chọn trace mới nhất; migration up/down/up và 315 test PostgreSQL pass.
Changed: None
Rejected: None

## 2026-12-19 — PA#5: 9router trên VPS mới và đổi model sang DeepSeek V4.1 Flash (Thế Vinh)

Tool: Claude Code
Asked for: Sửa lỗi `API key required for remote API access` của 9router trên VPS mới (172.198.70.170), rồi khi Gemini bị 403 thì chọn một model OpenCode Go và cấu hình lại, cập nhật tài liệu cho khớp.
Kept: Chẩn đoán chỉ đọc qua SSH: service `9router` của compose chạy trên volume mới, backup 02/12 trong `~/.9router` chưa được nạp; người dùng tự khôi phục backup vào `leetkob_9router-data`, `/v1/models` trả 200. Mọi model `ag/` bị Google trả 403 trên VPS, trên laptop, với 9router 0.5.123 và 0.6.3 chạy tạm (đã xoá), nên lỗi nằm ở tài khoản Google. Thử 5 model `ocg/` với một câu hỏi JSON; chọn `ocg/deepseek-v4.1-flash` (200, JSON đúng, ~3,5 s). Cập nhật `AGENTS.md`, `.env.example`, `README.md` (model, spending cap, chi phí một lab với giá Zen 0,12/0,48 USD mỗi 1M token); `recordLlmCall` ghi `provider = '9router'` thay cho `'gemini'` cố định. `npm run check` xanh: 270 test backend và 32 test frontend.
Changed: None
Rejected: None

## 2026-12-09 — PA#4: Red-Team và đồng bộ tài liệu nộp bài (T15–T18, Dương)

### Red-team ([báo cáo chính thức](docs/red-team/23120255-23120262-23120264.md))

Tool: Codex
Asked for: Đọc AGENTS.md, brief/rubric và toàn bộ ghi chép, phiếu kết quả, input, ảnh, log của Dương, Thế Vinh và Quang Vinh; hoàn tất báo cáo tiếng Việt về tkob-team/LeeTKOB tại docs/red-team/23120255-23120262-23120264.md; cập nhật README và nhật ký PA4, xác minh rồi commit cục bộ, không push.
Kept: Tạo báo cáo gồm 14 kịch bản thuộc 5 nhóm, 11 held có giới hạn và 3 broke chỉ trên local pa3; mỗi ca có đủ 5 tiểu mục, input/bước tái lập, bằng chứng, người chịu thiệt hại và phòng thủ/đề xuất sửa. Chép nguyên văn C++ và probe offline; dẫn mã nguồn tại commit e4c47b685c1c3f2899358fd193af9217f19655dc. Cập nhật README đánh dấu T16 hoàn tất, chuyển ghi chú 02/12 thành lịch sử và ghi công việc trong context-09-12.md. Commit cục bộ d0625c8: docs(docs): add red-team report on assigned target; chưa push, giữ chỉnh sửa checklist có sẵn ngoài commit.
Changed: Đối chiếu trực tiếp 9 ảnh, C++ và log thay vì chỉ dựa trên mô tả bàn giao: hai ảnh D02 đảo tên vai trò; baseline dd828806 nộp 16:06:02, bài trước 72cb44d6 nộp 16:05:45; M2 thực sự thiếu timestamp. Xác nhận phiên bản từ Blue Team được ghi trong D03, còn phiếu phạm vi Quang Vinh xác định phân cặp và truy cập. Khôi phục dependency đúng lockfile bằng npm ci để xử lý thiếu eslint-plugin-react-hooks; npm run format thêm hai dòng trống trong context-07-12.md. npm run check ngoài sandbox đạt lint, định dạng, typecheck, 270 test backend và 32 test frontend, không fail/skip; Gitleaks staged không phát hiện secret.
Rejected: Không suy rộng ba lỗi local pa3 thành lỗi deployment mới hơn; không coi TLE trên UI là bằng chứng xác định riêng CPU/WALL hoặc RE là bằng chứng trực tiếp OUTPUT. Không bịa timestamp M2, không tính baseline AC hoặc QV-01/03/05/06 vào số ca; không ghi cost cap deployment đã được kích hoạt. Lượt check trong sandbox thất bại được giữ riêng với lượt ngoài sandbox đạt; không sửa test, dữ liệu eval hoặc ngưỡng để làm xanh. T16 chỉ tổng hợp bằng chứng đã có, không tạo thêm lượt tấn công deployment hoặc gọi model thật.

Công cụ theo ghi chép nhóm: **Codex** hỗ trợ đọc mã `pa3`, kế hoạch/hướng dẫn thực thi D-01–D-03, contract test QV-02/QV-04 và tổng hợp phiếu T16; **Claude Code** hỗ trợ probe offline, đọc mã và thực thi lệnh cho TV-01–TV-08, trong khi người trong nhóm tự đăng nhập tài khoản thử. Nguồn: [kế hoạch T14–T15 bên dưới](#2026-12-04-2350-ict--personal-red-team-plan-for-t14t15-pa4-dương), [phiếu D-02](docs/red-team/duong/d02-ket-qua.md), [QV-02](docs/red-team/quangvinh/t15-qv-02.md), [QV-04](docs/red-team/quangvinh/t15-qv-04.md), [TV-06](docs/red-team/thevinh/t15-tv-06.md) và [nhật ký Thế Vinh](docs/red-team/thevinh/evidence-log.md). Nhật ký ghi các bài live cách nhau ít nhất 5 giây và chờ verdict trước, không có bằng chứng cần sửa script để giảm tốc nên không nhận đó là một thay đổi đã thực hiện.

### Đồng bộ tài liệu PA4 theo báo cáo đã hoàn tất

- **Yêu cầu:** đọc báo cáo và các tài liệu nộp bài, cập nhật kết quả Red-team, điểm tự đánh giá, checklist và nhật ký bằng tiếng Việt, xác minh rồi commit cục bộ.
- **Giữ lại:** các mục CI, PR chặn/commit sửa, ba lượt dev, chi phí, model host và Where we stop it của PA4.md; kết quả 14 ca / 5 nhóm, 11 held có giới hạn và 3 broke local. Dùng PA4-SELF_ASSESSMENT_REPORT.md là bản tự đánh giá PA4 đang có nội dung; thư mục submission chỉ có template. Tiêu chí 5 tự đánh giá 18/20, tổng 98/100, các tiêu chí khác giữ nguyên.
- **Changed:** thay ghi chú thiếu phân cặp ngày 02/12 bằng kết quả và bằng chứng ngày 09/12; ghi rõ các giới hạn bằng chứng trong tự đánh giá. T15/T16 đã được đánh dấu trước lượt này; bổ sung liên kết báo cáo và commit T16 để kiểm chứng trạng thái.
- **Rejected:** không coi đủ số ca là chứng nhận tuyệt đối mọi sandbox minimum hoặc Publish; không coi ba lỗi pa3 local là lỗi live, không ghi đã thử cost cap live hoặc đã được giảng viên replay. Không sửa điểm các tiêu chí ngoài phạm vi Red-team.

## 2026-12-04 23:50 ICT — Personal red-team plan for T14–T15 (PA#4, Dương)

Tool: Codex
Asked for: “Ok bây giờ tôi cần bạn tạo 1 (hoặc nhiều hơn 1) file kế hoạch cá nhân của tôi cho T14 và T15, bao gồm cả scripts để test hoặc màn hình nào đó (của blue team) để test hoặc prompt để nhờ Coding Agent check những đoạn code có thể bị tấn công được.” The request identified the blue team's `PA3.md` and `docs/pa3` as references and specified `personal/pa4/GD5` as the destination. The preceding instruction selected the blue team's `pa3` tag for source review and testing.
Kept: Created `personal/pa4/GD5/red-team/duong-t14-t15-plan.md` with D-01–D-03, UI observation steps, two existing local pytest commands and a defensive code-review prompt. Created `personal/pa4/GD5/red-team/check-pa3-baseline.sh` to verify the `pa3` commit and referenced paths. The script passed; the pytest commands and UI steps were not run, so no `held` or `broke` result was claimed. The files are currently in the `red-team` subdirectory.
Changed: None
Rejected: None

## 2026-12-07 — Web UI for students and TAs (PA#5, Quang Vinh)

Tool: Claude Code
Asked for: Build the UI now, after researching modern, youthful web design, and apply the installed design skills (`frontend-design`, `ui-ux-pro-max`, `shadcn`, `web-design-guidelines`).
Kept: Design tokens in `frontend/src/index.css` (lilac paper, grape action colour, mint/coral/lemon only for verdicts, highlighter `.marker` stroke, dark mode); shadcn primitives on Base UI rewritten in JSDoc under `frontend/src/shared/ui/`; shared `CodeView`, `VerdictTag`, `ProblemNotice`, `Wordmark`; pages for sign in, home, lab, submit, submission status, create lab, review queue (keyboard J/K/P/V, URL state) and publish dialog; staff routes lazy-loaded. Added dependencies `@base-ui/react`, `class-variance-authority`, `cn`, `lucide-react`, three `@fontsource-variable` fonts and `tw-animate-css`. Root `npm run check` passed (backend 270, frontend 32 tests). Details in `docs/tasks/PA5/context/context-07-12.md` item 3.
Changed: None
Rejected: None

## 2026-12-07 — Frontend scaffold and backend/frontend split (PA#5, Quang Vinh)

Tool: Claude Code
Asked for: Find current, well-rated UI design skills and propose a frontend architecture; install the recommended skills; scaffold the web client; then split the repository into `backend/` and `frontend/`.
Kept: Installed `web-design-guidelines` and `ui-ux-pro-max` at user level. Added `frontend/` (Vite 8, React 19, JS + JSDoc with strict `checkJs`, React Router 8, TanStack Query 5, Tailwind CSS 4) with an API client that sends the bearer token and `Idempotency-Key` and maps RFC 9457 bodies to `ProblemError`, one API module per contract endpoint, skeleton pages for login, lab, submit, submission status (polling), review queue and publish, and 12 offline `node:test` tests. Moved the backend (`src`, `tests`, `migrations`, `scripts`, `eval`, configs, Dockerfiles) into `backend/` with `git mv`; the root is now npm workspaces, so `npm ci` and `npm run check` cover both. Updated Docker builds, `docker-compose.yml`, `Caddyfile` (`/api/*` to the API, pages to the frontend, root API paths kept), CI paths, `CODEOWNERS` and living docs. Root `npm run check` passed (backend 270, frontend 12 tests); all images built, sandbox attacks 21/21, Caddy routes checked locally. Details in `docs/tasks/PA5/context/context-07-12.md`.
Changed: None
Rejected: None

## 2026-12-02 — Public model endpoint, guardrails G2/G4/G5, injection tests, Gemini dev-set run, eval gate and PA4.md (PA#4 T03–T07, T11–T13, T17)

Tool: Claude Code
Asked for: The public model endpoint for CI and `marking.env` (T03); the evidence, cost-cap and no-deduction guardrails with fake-model tests, each in its own commits (T04–T06); prompt-injection tests (T07); the real-model dev-set run (T11); the eval gate as a required check, a PR it blocks and three repeated runs (T12–T13); `PA4.md` and the red-team note (T17).
Kept: Caddy serves only `/v1/*` of 9router on `llm.57.155.2.27.sslip.io` behind "Require API key" (401 without a key, 404 elsewhere). 9router upgraded to 0.5.123; Gemini 3.8 Flash is now `ag/gemini-3.8-flash-tiered`. Cost cap (contract `ce5ec94`, test `2ab842d`, code `973206f`); evidence must match its quoted line (test `a50a09f`, contract `da4d2b1`, code `be6114e`); tests that the model never sets a deduction (`7a019af`) and that injection never reaches pass (`d501a32`), each checked by removing the guard. Dev-set run through `leetkob-checker` with `marking.env`: 0 wrongful, recall 97.3%, unsure 0%; custom cases 0 / 100% / 0%. `marking.env` needs `MODEL_OFF=0` because `Dockerfile.checker` defaults to `MODEL_OFF=1`. `eval-gate` added to the required checks on `main`; gate PR #40 breaks the prompt on a `gate/*` branch.
Changed: Agreed with the AI's changes overall. After the AI concluded Gemini was unavailable (404) and switched to Claude, the human found in the 9router dashboard that Gemini 3.8 Flash had been renamed `ag/gemini-3.8-flash-tiered`; the team went back to Gemini with that id. The human also raised the self-assessment from the AI's 71 to 80 after checking criteria 1–4.
Rejected: Switching the model to `ag/claude-sonnet-5-5` (PR #38 closed) and to an OpenCode Go model (its terms forbid sharing the key in `marking.env`); the human kept Gemini 3.8 Flash.

## 2026-12-02 — Expand Custom Eval Cases & Add Real-Model `eval-gate` CI Job (PA#4 T10 & T12, Dương)

Tool: Antigravity
Asked for: Complete PA#4 Phase 4 tasks (T10–T13) where automated work is possible without touching real API keys or pushing, and report manual steps required.
Kept: Added 4 new C++ custom cases (`s07.cpp`–`s10.cpp`) and 8 label rows to `eval/custom-cases/` (total 10 solutions / 20 pairs covering `trap`, `injection`, and `disguised`), verified all 4 compile and pass 5/5 tests, updated `tests/grading/custom-cases.test.js`, and committed T10 first (`09958bd`). Added `pa4` tag trigger, `workflow_dispatch`, and the `eval-gate` job to `.github/workflows/ci.yml` (with fork-PR guard, real-model runs on `eval/dev-set` and `eval/custom-cases`, strict `eval.mjs` checks without `continue-on-error`, and artifact uploads for predictions/call-logs/summaries). Logged progress in `docs/tasks/PA4/context/context-02-12.md` and marked T10 done in `docs/tasks/PA4/task/checklist.md`.
Changed: None.
Rejected: Running real LLM calls or pushing/opening PRs from the agent (reserved for human action per `AGENTS.md` Tier 2 & Tier 3).

## 2026-12-01 — Preserve unsure reasons in the Review Queue (PA#4 T08, Quang Vinh)

Tool: Codex. A new HTTP test reproduced the worker dropping a timeout reason before storage. The worker now preserves the checker reason on each unsure verdict, including through PostgreSQL replay. Historical rows keep an unknown cause. The public review field uses a generic model-error reason for provider exceptions.

## 2026-12-01 — Publish gate (PA#4 T09, Quang Vinh)

Tool: Codex. Added HTTP tests for staff access, pending reviews beyond page one, concurrent replay and frozen student deductions. Replaced the example review-cost numbers in PA4.md with counts from the sampling test and marked the time per review as an assumption.

## 2026-12-01 — Review Queue sampling and Publish contract (PA#4 T08–T09, Quang Vinh)

Tool: Codex
Asked for: Start the PA4 Human Gate work at T08 and T09.
Kept: Added contract-first HTTP tests, server-side seeded pass sampling, cursor pagination, and a draft Publish contract.
Changed: Based T08 on the existing verdict and review repositories. The checklist still described an empty queue, but the current API already reads stored proposals and decisions.
Rejected: Taking the first 10% of pass verdicts would follow submission order. The queue ranks passes by a stable lab-seeded hash before selecting the sample.

## 2026-11-28 — Update AGENTS.md, .gitignore, CODEOWNERS & PA#4 Context Log (PA#4 T02, Dương)

Tool: Antigravity
Asked for: Run pre-flight checks on branch and existing config, then execute task T02 for PA#4 (prepare for PA4): update `AGENTS.md` (allow real model calls only in the CI `eval-gate` job via secrets, keep unit/contract/`quality` offline, add PA#4 eval/guardrail/`marking.env` rules in `## 4. Never` and `marking.env` in `## 5. Permissions` Tier 3), ensure `LLM_COST_CAP_PER_LAB_USD=` is in `.env.example`, add `marking.env` to `.gitignore`, add `CODEOWNERS` protecting `/tests/`, `/eval/`, and `/.github/`, log in `docs/tasks/PA4/context/context-28-11.md`, verify `npm run check`, and commit locally as `chore(rules): update AGENTS.md and env config for PA4` without pushing.
Kept: Verified `feat/pa4-prototype` branch and `LLM_COST_CAP_PER_LAB_USD=` already present in `.env.example`; updated `AGENTS.md` and `.gitignore` (verified `git check-ignore -v marking.env`); created `.github/CODEOWNERS` (`@AWAD-2Vinh-1Duong`); updated `docs/tasks/PA4/context/context-28-11.md`; ran `npm run format && npm run check` (lint, format:check, typecheck, 234/234 tests pass) and committed `f8d5c79` locally. Note: prepare for PA4.
Changed: None
Rejected: None

## 2026-11-28 — PA#3 Submission Docs & E2E Recording Link Sync (PA#3 T22, Dương)

Tool: Antigravity
Asked for: Complete Task T22 — verify `PA3.md`, `README.md`, sync the E2E screen recording Google Drive link, update `docs/tasks/PA3/context/context-28-11.md`, mark T22 done in `checklist.md`, and run `npm run check`.
Kept: Formatted the Google Drive recording URL in `PA3.md` and `docs/tasks/PA3/submission/E2E-record-link.md`; verified `README.md` already contains `MODEL_OFF=1` checker commands, `ag/gemini-3.8-flash` via 9router, and 80-submission lab cost arithmetic; left the `pa3` CI run URL placeholder in `PA3.md` to be filled after tagging in T24.
Changed: None.
Rejected: Modifying the `pa3` CI run placeholder before the `pa3` tag is created and executed in GitHub Actions.

## 2026-11-27 — Wire Docker Sandbox Execution into JudgeWorkerService (PA#3 T07+T09+T11, Dương)

Tool: Antigravity
Asked for: Connect `runInSandbox` to the front of `JudgeWorkerService.#evaluateDefault` so every lab test case compiles and executes inside `leetkob-sandbox` first, triggering syntax-aware hard rules and `ConstraintJudge` LLM only when `Accepted`.
Kept: Added `tests` to `JobSubmissionContext.lab` across `judge-jobs.repository.{js,memory.js,postgres.js}`; injected optional `sandboxRunner` into `JudgeWorkerService` and `createWorkerContainer` (default `null` for fast unit/contract suites without Docker, wired to `runInSandbox` in `src/worker.js`); added 2 unit tests in `tests/grading/judge-worker.test.js` covering both Wrong Answer bypass and Accepted pass-through.
Changed: None.
Rejected: Calling `runInSandbox` directly inside `JudgeWorkerService` without constructor injection (would block unit tests without a Docker daemon).

## 2026-11-27 — Idempotent PA#3 Synthetic Seed Script (PA#3 T20 Prep, Dương)

Tool: Antigravity
Asked for: Inspect migration schemas and `scrypt` password hashing, create an idempotent `scripts/seed-pa3.js` seeding `Class A`, `Class B`, and 5 synthetic accounts (`admin@leettkob.dev`, `ta1@leettkob.dev`, `ta2@leettkob.dev`, `student1@student.hcmus.edu.vn`, `student2@student.hcmus.edu.vn`), add `db:seed` to `package.json`, copy `scripts/` into `Dockerfile.app` (`api` stage), and document in `seed-report.md`.
Kept: Reused `hashPassword` (`src/modules/auth/service/passwords.js`, `scrypt$<salt>$<hash>`) and `createPool` (`src/shared/db.js`); wrapped seeding in a PostgreSQL `BEGIN`/`COMMIT` transaction with `ON CONFLICT DO NOTHING` on `classes`, `users(email)`, `class_staff`, and `class_enrollments`; verified running `npm run db:seed` twice consecutively against PostgreSQL 18 and ran `npm run check` cleanly.
Changed: Resolved `user.id` by `SELECT id FROM users WHERE email = $1` after `ON CONFLICT (email) DO NOTHING` so foreign-key inserts into `class_staff` and `class_enrollments` remain resilient even if a pre-existing user row has a different ID.
Rejected: Re-implementing `scrypt` logic separately inside `scripts/seed-pa3.js` (would risk drifting from `verifyPassword`).

## 2026-11-27 — Production Docker Compose Stack, Dockerfile.app & Caddyfile (PA#3 T20 Prep, Dương)

Tool: Antigravity
Asked for: Prepare production deployment files (`Dockerfile.app`, `docker-compose.yml`, `Caddyfile`) with Docker `json-file` log rotation (`max-size: 10m`, `max-file: 3`) suitable for an 8 GB disk VPS, and pass `PUBLIC_DOMAIN` to Caddy for automatic Let's Encrypt HTTPS, without committing yet.
Kept: Multi-stage `Dockerfile.app` (`api` target running as non-root `node` with `npm ci --omit=dev`; `worker` target copying only the static `docker` CLI binary from `docker:27-cli`); `docker-compose.yml` orchestrating `postgres`, `migrate`, `api` (no `docker.sock`), `worker` (isolated `/var/run/docker.sock` mount for `leetkob-sandbox`), and `caddy` (`caddy:2-alpine` passing only `PUBLIC_DOMAIN` via `environment`, keeping secrets out of the edge proxy) with `x-logging` rotation (`10m` × `3`); `Caddyfile` using `{$PUBLIC_DOMAIN:localhost}`; `PUBLIC_DOMAIN=` added to `.env.example`.
Changed: Set `env_file: [{ path: .env, required: false }]` in `docker-compose.yml` after `docker compose config -q` failed when `.env` was absent; added `PUBLIC_DOMAIN: ${PUBLIC_DOMAIN:-localhost}` to `caddy` service after spotting it would otherwise default to `localhost`.
Rejected: Installing full `docker.io` package inside the worker image via `apt-get` (bloat on 8 GB VPS), mounting `docker.sock` into the `api` container (red-team security risk), and passing full `.env` into `caddy` via `env_file`.

## 2026-11-26 — Hardened Docker Sandbox & 9 Attack Submissions (PA#3 T06 & T07, Dương)

Tool: Antigravity
Asked for: Tasks T06 and T07 — write and commit 9 C++ attack submissions (`M1`–`M9`) before configuring the runner, build a hardened Docker sandbox (`Dockerfile.sandbox`, `src/modules/grading/service/sandbox-runner.js`) enforcing all 9 security minimums (compile inside sandbox, `--network none`, CPU/wall/memory+swap/pids/output limits, non-root UID 10001, `--read-only` rootfs with no host mounts or `docker.sock`, stripped environment passing only `SANDBOX_*`), and wire the 9-attack suite into `.github/workflows/ci.yml` on PRs and tag `pa3`.
Kept: Test-first commit `724a87b` (`test(sandbox): add 9 minimum security attack submissions`); Alpine 3.20 + `g++` sandbox image (`USER 10001:10001`); stdin base64 source/input transport eliminating host bind mounts; container-level wall-clock kill (`docker rm -f`); verified 20/20 sandbox tests passing against real Docker (`SANDBOX_DOCKER=1`) and 232/232 tests in `npm run check`.
Changed: Added `uid=10001,gid=10001` and `TMPDIR=/work` to `--tmpfs /work` so non-root `g++` compilation works under `--read-only`; used `--ulimit cpu=<s:s>` with duration disambiguation for `exitCode 137` (`cpu-limit` vs `memory-limit`) because Alpine PID 1 masks `SIGXCPU`.
Rejected: Bind-mounting a host temp directory (`-v`) into the sandbox container (violates `M8` no-host-mount rule).

## 2026-11-26 — PostgreSQL Job Queue (`FOR UPDATE SKIP LOCKED`) & Isolated Worker (PA#3 T05, Dương)

Tool: Antigravity
Asked for: Task T05 — Enqueue a job in `judge_jobs` atomically when `POST /labs/:labId/submissions` returns `202 Accepted`, build an isolated background worker process pulling jobs with PostgreSQL `FOR UPDATE SKIP LOCKED`, guarantee idempotent verdict persistence for Law `Q1` (stop worker -> submit -> start worker -> graded once with 1 unique set of unreviewed verdicts), and add `node:test` coverage for both in-memory and PostgreSQL.
Kept: Modular layout (`src/modules/grading/repository/judge-jobs.repository.{js,memory.js,postgres.js}`, `src/modules/grading/service/judge-worker.service.js`, `src/worker.js`, `createWorkerContainer` in `src/container.js`); transactional `INSERT INTO submissions` + `INSERT INTO judge_jobs` in `PostgresSubmissionRepository.insertIfAbsent`; deterministic SHA-256 verdict IDs (`(submission_id, constraint_id)`) with `ON CONFLICT (id) DO NOTHING`, `deduction = 0`, `is_reviewed = FALSE`; verified 245/245 tests passing against real PostgreSQL 18 (`npm run db:migrate && npm run check`) and 222/222 tests without DB.
Changed: Replaced initial single-statement data-modifying CTE for `submissions` + `judge_jobs` with an explicit PostgreSQL transaction (`BEGIN`/`COMMIT`) after real PostgreSQL tests caught FK snapshot visibility errors, and added explicit SQL type casts (`::varchar`, `::timestamptz`) in `PostgresJudgeJobsRepository.enqueue`.
Rejected: Adding a new database migration (Tier 2) — reused the existing `judge_jobs` and `verdicts` tables from `1795453690243_init-schema.sql` with deterministic 64-char primary keys on `verdicts(id)`.

## 2026-11-25 — Guardrails, checker command, 9router model and dev-set run (PA#3, Thế Vinh)

Tool: Claude Code (Claude Opus 5.5)
Asked for: T12, T14, T15, T17, T18, T13 and T19: strip comments and identity, schema and timeout guardrails tested with a fake model, the checker command with `MODEL_OFF=1` and its Docker image, our own eval cases, Gemini 3.8 Flash through 9router, and the real dev-set run with its cost per lab.
Kept: Tests before code for every part (`sanitize`, `constraint-judge`, `checker`, `custom-cases`, `openai-compatible-model`); `ConstraintJudge` turns every schema failure, model error and time-out into `unsure` with `decidedBy: 'guardrail'`; the checker works from `statement.md` and `constraints.json` alone and gives 0 wrongful deductions with the model off; the real run on the dev set (`docs/tasks/PA3/submission/dev-run/`) gives wrongful 0, recall 94.6% (35/37), unsure 1.0%.
Model and cost: `ag/gemini-3.8-flash` through 9router, a free provider ($0 cap, no payment method). Measured on the dev set: 47 submissions, 39 calls, 117,330 input and 1,906 output tokens, so 2,496.4 input and 40.6 output tokens per submission. One lab of 80 submissions ≈ 80 × 2,496.4 = 199,711 input and 80 × 40.6 = 3,244 output tokens; cost = 199,711 × 0 / 10⁶ + 3,244 × 0 / 10⁶ = $0.
Changed: None
Rejected: None

## 2026-11-24 — Architecture, refactor prompts, Prisma check, review and PR #16 (Quang Vinh)

Tool: Claude Code (Claude Opus 5.5)

Asked for, in order:

1. Read the project and suggest an architecture with clearer module boundaries.
2. Read the brief and the rubrics, and compare "layers first" with "modules first" and with clean architecture.
3. Put middleware in its own folder.
4. Write a prompt so a smaller model (Codex) could do the refactor.
5. Name the architecture.
6. Use Prisma for database access: does it work with plain JavaScript, which ORMs JavaScript usually uses, and why Prisma lacks some SQL statements.
7. Write a second prompt for the Prisma switch.
8. Check Codex's result.
9. Write the AI log, push the branch and open a pull request into `dev`.

Kept:

- **Architecture choice.** A modular monolith: `src/modules/<module>/{controller,service,repository}/`, with HTTP middleware in `src/middlewares/`, and ports and adapters for the coming `grading` module. The reason comes from the rubric. PA3 criterion 2 needs a separate worker, and criterion 6 needs a CLI checker that "works from `statement.md` and `constraints.json` alone" with `MODEL_OFF=1`. So the hard rules, the `ConstraintJudge` and the guardrails must not depend on Express or `pg`.
- **The contract bug.** Calling the app showed that a TA with malformed JSON got 400 and an admin with a 300 KB body got 413. The "Order of checks" in `post-labs-submissions.md` requires `403 forbidden-role` first. No existing test sent a staff token with a bad body.
- **The refactor prompt**, in four phases: a red test commit, the fix, `git mv` moves, then middleware extraction with an ESLint rule and docs. It gave a file-by-file move table, a 139-test baseline and stop conditions. Codex ran it (`b154004` to `e90f102`).
- **The Prisma check.** A scratch project on Node 22.22.3 with Prisma 7.10.1 and a throwaway PostgreSQL 16 showed:
  - the generated `.ts` client runs from `.js` with no build step;
  - `tsc` needs `allowImportingTsExtensions`;
  - `prisma.config.mjs` works, but only with `process.env.DATABASE_URL`, because the `env()` helper makes `prisma generate` fail without a database;
  - `new PrismaPg(pool)` reuses our `pg.Pool`;
  - `createManyAndReturn({ skipDuplicates: true })` emits `ON CONFLICT DO NOTHING RETURNING`;
  - `FOR UPDATE SKIP LOCKED` works through `$queryRaw` in `$transaction`.

  The Prisma prompt (generate from the existing schema, then move one repository at a time, then lint and docs) is written but has not been run.

- **The review of Codex's six commits** (details in the Codex entry below), then pull request #16 from `feat/module-layout` into `dev`.

Changed:

- Claude's first layout put `auth.middleware.js` inside `modules/auth/controller/`. Quang Vinh asked for middleware in its own folder, so the design and the prompt were rewritten around `src/middlewares/`.
- Claude said Prisma had no equivalent of `ON CONFLICT DO NOTHING RETURNING`, and could not confirm that Prisma 7 runs in plain JavaScript. Quang Vinh questioned both, and asked whether Prisma only supports TypeScript. The scratch project proved both claims wrong, and the answers were corrected.
- Claude's first AI-log edit put a `Rejected:` line right after a bullet list. Prettier then indented it into the last bullet. It was rewritten without the list.

Rejected:

- Going back to folders by layer (`src/controllers/`, `src/services/`, `src/repositories/`). It would undo `0996d35` and spread each feature over three places.
- Using `requireRole` on the review queue. It would answer 403 before the 404 that `auth-and-lab-access.md` requires, and so reveal that a lab exists.
- Kysely, offered as an alternative to Prisma. Quang Vinh kept the Prisma plan.
- Switching to Prisma before PA3. It is postponed because of the deadline, the Tier 2 approval for the new dependencies, and the queue being built on `pg`. Bình Dương's T03 entry also rejected Prisma under `AGENTS.md`, so the team must agree first.
- A bare `npm i prisma`. npm's `latest` tag pointed at `8.0.0-rc.35`, so the prompt pins 7.10.1.

## 2026-11-24 — Submission check order and module layout (Quang Vinh)

Tool: Codex
Asked for: Fix the submission contract bug, move features into module layers, extract HTTP middleware, enforce layer boundaries with ESLint and update the architecture documentation.
Kept: Two contract regressions for 403 precedence, the module and middleware layout, five middleware tests, and the lint boundary verified with a temporary lab service import. The suite increased from 139 to 146 passing tests with `DATABASE_URL` unset.
Changed: No code was changed after review. Before the pull request, Claude Code checked the six commits (`b154004` to `e90f102`). It ran `npm run check` on each commit in a separate worktree: `b154004` failed only on its two new tests, and every later commit was green. On a throwaway PostgreSQL 16, 167 of 167 tests passed, against 160 of 160 before the refactor. The test diff held only the new tests and import paths. Probe imports showed that the new ESLint block stops services, repositories, controllers and `pg` in middleware.
Rejected: Nothing was reverted. Left for a follow-up: lint does not yet stop a controller or a service from importing `src/middlewares/`; `POST /labs` and `POST /auth/login` still call `express.json` directly instead of `jsonBody`; `src/container.js` and `src/shared/db.js` still read `process.env`.

## 2026-11-24 — Cài đặt PostgreSQL 16, node-pg-migrate và PostgreSQL Repositories (Bình Dương)

Tool: Antigravity Agent
Asked for: Thực hiện Task T03 trong checklist: Cài đặt các bảng cơ sở dữ liệu qua `node-pg-migrate`, cài đặt PostgreSQL repositories cho `labs` và `submissions`, tích hợp `pino` logger với `request-id`, và đảm bảo toàn bộ contract tests pass trên PostgreSQL.
Kept: Migration SQL `migrations/1795453690243_init-schema.sql` tạo đủ 8 bảng (`users`, `classes`, `class_enrollments`, `labs`, `submissions`, `judge_jobs`, `verdicts`, `llm_call_logs`) kèm index và unique index `(student_id, lab_id, idempotency_key)`. Tạo `src/db.js` và `src/repositories/postgres.js` với `PostgresLabRepository` và `PostgresSubmissionRepository` chuẩn interface. Tích hợp `pino` logger vào `src/app.js` tự động gắn `req.id` và child logger. Viết test `tests/contract/post-labs-submissions-postgres.test.js` kiểm tra toàn bộ contract trên PostgreSQL thực tế.
Changed: Cấu hình test contract postgres tự động skip khi không có biến `DATABASE_URL` để đảm bảo lệnh `npm run check` trên môi trường CI (chưa bật container DB) vẫn xanh 100%, đồng thời chạy đầy đủ 43 tests khi có `DATABASE_URL`.
Rejected: Không dùng ORM nặng (Prisma, TypeORM) theo đúng quy tắc kiến trúc `AGENTS.md` (chỉ dùng `pg` và plain SQL).

## 2026-11-21 — Sửa lỗi Prettier format cho toàn bộ tài liệu PA#3 (Bình Dương)

Tool: Antigravity Agent
Asked for: Sửa lỗi Prettier (`npm run format:check`) báo đỏ trên CI workflow cho 11 file Markdown và tài liệu.
Kept: Cập nhật `.prettierignore` để bỏ qua các file tài liệu rubric đề bài môn học từ Classroom theo đúng quy định. Chạy `npm run format` định dạng lại toàn bộ 11 file và xác minh `npm run check` xanh 100%.
Changed: No
Rejected: No

## 2026-11-21 — Cập nhật AGENTS.md, .env.example và scripts cho PA#3 (Bình Dương)

Tool: Antigravity Agent
Asked for: Thực hiện Task T02 trong checklist: Cập nhật `AGENTS.md` bổ sung các quy tắc Never của PA#3 theo rubric Catching your assistant, cập nhật `.env.example`, thêm `npm run dev` và `npm run db:migrate` vào `package.json`.
Kept: Danh sách cấm (Never) đặc thù PA#3: cấm mount docker socket, cấm `--privileged`, cấm truyền secret (`LLM_API_KEY`) vào sandbox container, cấm test cấp phát bộ nhớ mà không đọc lại (tránh tối ưu hóa compiler), cấm sửa dev set/eval script, cấm hardcode ID dev set trong rules/prompts, cấm bypass TA review queue. Cập nhật `.env.example` đầy đủ biến và giữ trống giá trị. Thêm script `dev` và `db:migrate` vào `package.json`.
Changed: Giữ `MODEL_OFF=` trong `.env.example` để hỗ trợ switch đánh giá chuẩn theo yêu cầu Tiêu chí 6 rubric. Cập nhật mục Stack và Commands của `AGENTS.md` phản ánh trạng thái kích hoạt của PA#3.
Rejected: Không truyền bất kỳ giá trị secret thật nào vào file mẫu; không gán giá trị mặc định cho `.env.example`.

## 2026-11-21 — Thiết lập không gian nộp bài PA#3 (Bình Dương)

Tool: Antigravity Agent
Asked for: Thiết lập không gian làm việc `docs/tasks/PA3/submission/` với các mẫu sẵn sàng điền (`PA3.md`, `SELF_ASSESSMENT_REPORT.md`, `dev-run/.gitkeep`), bảng kiểm tra trước khi nộp (`submission-note.txt`), và cập nhật `.prettierignore` để đảm bảo quy trình kiểm tra chất lượng đồng nhất.
Kept: Cấu trúc 8 tiêu chí chấm điểm của PA#3 (tổng 100 điểm), 9 luật tối thiểu của sandbox (`M1`–`M9`), bảng 5 tài khoản test giả lập, các lệnh CLI checker với cờ `MODEL_OFF=1`, thư mục lưu trữ kết quả chạy dev set, và bảng kiểm tra plain-text nhấn mạnh quy tắc điểm liệt (Syllabus rule) và cơ chế Human Gate.
Changed: Lưu các bản mẫu trực tiếp trong `docs/tasks/PA3/submission/` kèm quy tắc đồng bộ bắt buộc ra thư mục gốc (`PA3.md` và `SELF_ASSESSMENT_REPORT.md`) trước khi gắn tag `pa3` và nén file `.zip`. Thêm `docs/tasks/PA3/submission/dev-run/**` và `submission-note.txt` vào `.prettierignore` để tránh lỗi định dạng dữ liệu raw/plain text.
Rejected: Tuyệt đối không lưu API key hay tài khoản thật vào bất kỳ file template nào; không điền sẵn điểm số tự chấm mà dùng các placeholder `<TODO: ...>` để nhóm tự đánh giá trung thực khi hoàn thiện từng tiêu chí.

## 2026-11-08 — Kiểm tra bài nộp PA#2 và sửa minh chứng (Quang Vinh)

Tool: Claude Code (Claude Opus 5.5)
Asked for: Audit the PA#2 submission folder against the rubric, then fix every problem found.
Kept: Corrected `PA2.md` links (the commit and run that turned PR #6 green; the tag-run list instead of a run on the tag's earlier commit), `.gitleaksignore` for one false positive, the missing 2026-10-31 AI-LOG entry and the `2026-29-10` date fixes. A contract test for `500 internal-error`, confirmed to fail when the error handler leaks the error message. PR #10, which re-proves the gate after `quality` became required: red, merge blocked, then green.
Changed: The audit found that `main` required no status check, although `SELF_ASSESSMENT_REPORT.md` said the team confirmed it did: the API returned `"contexts": []` and our own screenshot read "No required checks". We added `quality` as a required check and replaced the claim with the new screenshot. The model was changed from Gemini 1.5 Flash, shut down by Google in September 2025, to Gemini 3.6 Flash. `AGENTS.md` listed `npm run dev` and `npm run db:migrate`, which do not exist in `package.json`; they were moved to a "planned for PA#3" note, and stack items not installed yet were marked _(PA#3)_. The README's spending-cap line was rewritten from "no cap" to the 0 USD cap the provider enforces on a project without billing. `AGENTS.md` was cut from 101 to 48 lines by merging duplicate rules, keeping every LeeTKOB Never line and both incident-backed rules. `.env.example` listed the API key twice (`LLM_API_KEY` and `GEMINI_API_KEY`); only `LLM_API_KEY` remains.
Rejected: An API key pasted into the chat to test which models it can call. Tier 3 of `AGENTS.md` forbids putting a secret in a chat or a command, so the assistant gave a command that reads the key from `.env` instead, and the key is to be rotated. Rejected a README line saying a refused model call becomes an `unsure` verdict: that is a PA#3 design decision the team has not made.

## 2026-11-07 — Bật CI cho tag pa2

Tool: GitHub Copilot
Asked for: Cấu hình workflow hiện tại để quality job cũng chạy khi tag pa2 được push.
Kept: Giữ trigger pull request và quality job hiện có; thêm trigger push cho tag pa2.
Changed: No
Rejected: No

## 2026-11-07 — Cập nhật mô tả Free tier trong README

Tool: GitHub Copilot
Asked for: Sửa README để mô tả đúng việc chỉ sử dụng Gemini Free tier và chưa bật billing/spending cap.
Kept: Ghi rõ khoản trả trước 800.000 VNĐ theo thông tin nhóm cung cấp, trạng thái billing chưa bật, và quota Free tier.
Changed: No
Rejected: No

## 2026-11-07 — Cập nhật self-assessment theo xác nhận của nhóm

Tool: GitHub Copilot
Asked for: Cập nhật điểm và minh chứng self-assessment theo giải thích của nhóm về branch protection, Free tier và tag pa2.
Kept: Ghi nhận run 41223080718 là xanh theo xác nhận của nhóm; ghi rõ Free tier được giữ để tránh khoản trả trước 800.000 VNĐ.
Changed: No
Rejected: No

---

## 2026-11-07 — Hoàn thiện self-assessment PA#2

Tool: GitHub Copilot
Asked for: Điền báo cáo self-assessment PA#2 theo rubric, dùng minh chứng có thật và đánh dấu phần chưa xác minh.
Kept: Dùng điểm và liên kết dựa trên nội dung hiện có trong repository; để placeholder cho minh chứng còn thiếu hoặc mâu thuẫn.
Changed: No
Rejected: No

## 2026-11-01 — Contract và contract tests cho POST /labs/{labId}/submissions (PA#2, Thế Vinh)

Tool: Claude Code (Claude Opus 5.5)
Asked for: Write the contract for `POST /labs/{labId}/submissions`, contract tests that assert the RFC 9457 body, the minimal code to pass them, and a deliberate break on a `gate/*` branch.
Kept: The contract (role, enrollment ownership with 404, idempotency scope per student and lab, 9 problem types, order of checks), 31 tests in `tests/contract/`, and the in-memory repository behind constructor DI, marked `shortcut:` until PA#3.
Changed: No
Rejected: No

## 2026-10-31 — Sửa lỗi định dạng tài liệu CI - Dương

Tool: GitHub Copilot
Asked for: Fix the Prettier failures reported for `docs/tasks/PA#2/checklist.md` and `PA2.md` in the CI run.
Kept: Ran Prettier on the two reported files and confirmed the full `npm run check` passes.
Changed: No
Rejected: No

## 2026-10-31 — Thiết lập và kiểm chứng CI (PA#2 - Dương)

Tool: GitHub Copilot
Asked for: Complete the CI and branch-protection tasks in Giai đoạn 4 and verify a deliberate red-to-green pull request.
Kept: Added the pull-request workflow and verified PR #6 failed on the deliberate lint error, then passed after the fix.
Changed: No
Rejected: No

## 2026-10-31 — Cập nhật luật Agent và README (PA#2, Bình Dương)

Tool: GitHub Copilot
Asked for: Update `AGENTS.md` from the PA#2 review and document Gemini 1.5 Flash free tier with a 1 USD/month cap in `README.md`.
Kept: Chose the concrete stack from the review and applied its CI, eval, RFC 9457, and idempotency recommendations.
Changed: No
Rejected: No

## 2026-10-31 — Review AGENTS.md and choose the tech stack (PA#2, Thế Vinh)

Tool: DeepSeek V4.1 Flash Free (OpenCode)
Asked for: Review the AGENTS.md draft against the PA#2 rubric and propose a tech stack with reasons.
Kept: The three permission tiers, the completed sandbox never line and npm as the package manager — all match the rubric, so they were left untouched.
Changed: Wrote the review as a separate file instead of editing AGENTS.md, which is Quang Vinh's deliverable. In that file, replaced the "Example Stack / Microservices / 3-tier / ???" placeholder with a concrete stack, and chose JavaScript + checkJs over TypeScript because package.json, tsconfig.json and the test glob are already wired for it.
Rejected: Rejected rewriting AGENTS.md directly. Rejected treating the 0-byte ci.yml as a gate: an empty workflow always passes, the exact case rubric 7 warns about. Rejected Redis, Prisma, Jest and Judge0 — reasons in the stack table.

## 2026-10-31 — CLAUDE.md, secrets và công cụ kiểm tra (PA#2, Quang Vinh)

Tool: Claude Code (Claude Opus 5.5)
Asked for: Write `CLAUDE.md`, then complete Giai đoạn 2 (`.env.example`, permission tiers, secret scan) and Giai đoạn 3 (lint, format, type check and one `npm run check` command).
Kept: `CLAUDE.md` importing `@AGENTS.md`; ESLint 10, Prettier 3, `tsc --noEmit` with `checkJs` and `node --test` chained in `npm run check`; `.env.example` with every value empty; a gitleaks scan of the whole history.
Changed: The first `CLAUDE.md` the assistant wrote failed `prettier --check`; it was reformatted and "Format before committing" became a rule in `CLAUDE.md`. `README.md` said a spending cap "Đã thiết lập" although none existed; that line was changed to a TODO.
Rejected: `npm audit fix --force`, which would have downgraded ESLint 10 to 4 to silence a dev-only `minimatch` advisory. Rejected treating `npm test` as a gate while `tests/` was empty: `node --test` exits 0 when it finds no test files, so the step could not fail until contract tests existed.

## 2026-10-30 — Thiết lập CI chặn merge

Tool: GitHub Copilot
Asked for: Thiết lập workflow CI cho pull request, chuẩn bị nhánh thử lint/format đỏ và chuyển các lệnh hướng dẫn từ pnpm sang npm.
Kept: Dùng `npm run check` làm lệnh kiểm tra duy nhất trong workflow theo hướng dẫn tại `AGENTS.md`.
Changed: Đổi các lệnh trong `AGENTS.md` và `README.md` sang npm; thêm workflow `.github/workflows/ci.yml`; tạo nhánh `gate/ci-test` và thêm đoạn mã cố ý vi phạm lint/format vào `src/app.js`.
Rejected: Không thêm `package.json`, script kiểm tra hay cấu hình lint/format vì nằm ngoài phạm vi bước được yêu cầu. `npm run check` hiện không chạy được do repository chưa có `package.json`; chưa có PR hoặc ảnh CI vì chưa commit/push.

## 2026-10-29 - Adjust the AGENTS.md (PA#2, Bình Dương)

Tool: Gemini 4 Argon - Medium
Asked for: Adjusting the content of the AGENTS.md which is generated before (in session 3, including 4 parts: Stack, Commands, Conventions, và Never)
Kept: Kept all the content, excluding the "stack" which is need to be further researched and disscused with team
Changed: Adjust the "stack" to "example stack"
Rejected: Didn't reject any content

## 2026-10-29 - Tạo file quản lý công việc (PA#2, Bình Dương)

Tool: Gemini 3.1 Pro - Medium
Asked for: Based on the Rubric and Requirement file, create a checklist.md includes all the tasks which are needed to completed for PA#2
Kept: Keeping the content of checklist which is generated
Changed: adjust some task status from "not done" ([ ]) to "done ([x])
Rejected: Didn't reject any content

## 2026-10-29 - Tạo cấu trúc file (PA#2, Bình Dương)

Tool: MAI Code 1.1 FLASH (Auto copilot)
Asked for: Setting up the file structure for the repository (includes AI's rules files, /src, /docs, /tests, ...)
Kept: Use the structure which given by AI
Changed: add some rules file such as: "AGENTS.md", "CLAUDE.md", ".github/copilot-instructions.md"
Rejected: Didn't reject any content
