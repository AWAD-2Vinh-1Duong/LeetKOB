# LeeTKOB — Grading Harness & Quality Gate

LeeTKOB là nền tảng hỗ trợ Trợ giảng (TA) chấm bài tập lập trình C++ tự động kết hợp kiểm tra ràng buộc ngữ nghĩa (semantic constraints) trước khi công bố điểm. Dự án tập trung vào việc ngăn ngừa các vi phạm quy chế bài nộp (ví dụ: dùng thư viện cấm, sai giải thuật bắt buộc) mà các bài kiểm tra chức năng thông thường không bắt được.

Repo gồm hai phần, quản lý bằng **npm workspaces** (một `package-lock.json` ở thư mục gốc):

| Thư mục     | Nội dung                                                                                      |
| ----------- | --------------------------------------------------------------------------------------------- |
| `backend/`  | API Express, worker, checker CLI, migrations, test và dữ liệu eval (`backend/eval/`)          |
| `frontend/` | Giao diện web cho sinh viên và TA (Vite + React 19, JavaScript + JSDoc)                       |
| gốc         | `docs/`, `docker-compose.yml`, `Caddyfile`, `.github/`, `AGENTS.md`, `package.json` điều phối |

Mọi lệnh `npm run …` dưới đây chạy ở **thư mục gốc**.

## 1. Quickstart (Clone & Setup)

**Yêu cầu:** Node.js **>= 22** (kèm npm). Kiểm tra bằng `node -v`.

Để thiết lập môi trường phát triển cục bộ và đảm bảo vượt qua toàn bộ các cổng kiểm tra (quality gate), thực hiện theo các bước sau:

### Bước 1: Sao chép repository

```bash
git clone https://github.com/AWAD-2Vinh-1Duong/LeetKOB
cd LeeTKOB
```

### Bước 2: Cài đặt phụ thuộc

Cài đúng các phiên bản đã khoá trong `package-lock.json` cho cả `backend/` và `frontend/` (giống hệt CI):

```bash
npm ci
```

### Bước 3: Cấu hình biến môi trường

Dự án sử dụng file `.env.example` để khai báo các cấu hình môi trường cần thiết mà không chứa bất kỳ secret nào. Sao chép để tạo file cấu hình cục bộ:

```bash
cp .env.example .env
```

> **Cảnh báo an toàn**: File `.env` đã được liệt kê trong `.gitignore`. Tuyệt đối không commit bất kỳ thông tin nhạy cảm, API key hoặc mật khẩu nào vào lịch sử Git.

## 2. Quality Gate & Kiểm tra đồng nhất (One Command Checks)

Để đảm bảo chất lượng mã nguồn và thỏa mãn yêu cầu của Tiêu chí 3, các kiểm tra cục bộ và trên CI GitHub Actions sử dụng **cùng một bộ lệnh duy nhất**:

| Mục đích kiểm tra  | Lệnh thực thi (Local & CI) | Mô tả                                                                                                                        |
| ------------------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Lint Check**     | `npm run lint`             | ESLint của `backend/` rồi `frontend/` (mỗi phần một config)                                                                  |
| **Format Check**   | `npm run format:check`     | Prettier cho toàn repo                                                                                                       |
| **Type Check**     | `npm run typecheck`        | `tsc --noEmit` (`checkJs` strict) của `backend/` rồi `frontend/`                                                             |
| **Contract Tests** | `npm test`                 | Test `node:test` trong `backend/tests/` (contract, auth, labs, grading, sandbox, middlewares) và `frontend/src/**/*.test.js` |
| **Chạy tất cả**    | `npm run check`            | Lệnh tổng hợp chạy toàn bộ các kiểm tra trên trước khi commit/push                                                           |

Tất cả các lệnh trên khi chạy trên một bản clone mới đều phải trả về trạng thái màu xanh (green/pass).

- CI phải chạy **đúng** `npm ci` rồi `npm run check` — không thêm, không bớt bước nào so với local.
- Format check báo đỏ? Chạy `npm run format` để Prettier tự sửa, rồi commit lại.
- `npm run check` dừng ở bước đầu tiên bị lỗi (các lệnh nối bằng `&&`).

**Lệnh test (giảng viên có thể chạy sau khi đã cài xong dependency và ngắt mạng):**

```bash
npm ci                 # cần mạng, chỉ một lần
npm run lint           # ESLint
npm test               # toàn bộ test; dùng repository in-memory và model giả, không cần DB, Docker hay mạng
```

- Các test `*-postgres.test.js` tự bỏ qua khi không có `DATABASE_URL`. Để chạy chúng: `export DATABASE_URL=postgresql://...; npm run db:migrate; npm test`.
- Test sandbox chạy container thật chỉ khi có Docker và `SANDBOX_DOCKER=1`:
  ```bash
  docker build -f backend/Dockerfile.sandbox -t leetkob-sandbox backend
  cd backend && SANDBOX_DOCKER=1 node --test tests/sandbox/sandbox-attacks.test.js
  ```
- Không test nào gọi model thật (luật mục 4 `AGENTS.md`); lần chạy model thật là thủ công và nằm ở `docs/tasks/PA3/submission/dev-run/`.

## 2a. Chạy backend và frontend khi phát triển

```bash
npm run dev            # backend API (node --watch backend/src/server.js), cổng 3000
npm run worker         # backend worker (hàng đợi + sandbox)
npm run dev:frontend   # frontend http://localhost:5173, proxy /api -> http://localhost:3000 (đổi bằng API_ORIGIN)
npm run build          # build frontend ra frontend/dist
```

- Chạy lệnh cho riêng một phần: `npm run <script> -w backend` hoặc `-w frontend` (ví dụ `npm test -w frontend`).
- Kiến trúc frontend: `docs/architecture.md` mục 8.
- Khi deploy, `frontend/Dockerfile` build frontend vào image Caddy. `Caddyfile` chuyển `/api/*` (bỏ tiền tố) sang API, trả file tĩnh của frontend, trả `index.html` cho request trình duyệt có `Accept: text/html`, còn lại vẫn chuyển sang API ở đường dẫn gốc như trước.
- Mọi `docker build` chạy từ thư mục gốc (context `.`) vì workspaces dùng chung `package-lock.json`; riêng image sandbox dùng context `backend`.

## 2b. Checker command (`MODEL_OFF=1`)

One command reads a dataset folder in the dev-set layout (`problems/<id>/statement.md`, `constraints.json`, `solutions/<id>/*.cpp`) and writes one prediction line per (solution, constraint). With `MODEL_OFF=1` it runs the hard rules only, writes `unsure` for every semantic constraint and opens no network connection.

```bash
MODEL_OFF=1 node backend/src/checker.js --data backend/eval/dev-set --out predictions.jsonl
node backend/eval/dev-set/eval.mjs --data backend/eval/dev-set --predictions predictions.jsonl
```

Docker image (no `.env`, no tests or eval data inside):

```bash
docker build -f backend/Dockerfile.checker -t leetkob-checker .
docker run --rm --network none --memory 512m --pids-limit 64 -e MODEL_OFF=1 \
  -v "$PWD/backend/eval/dev-set:/data:ro" leetkob-checker --data /data > predictions.jsonl
```

Options: `--out <file>` (default: stdout), `--call-log <file>` (model calls, empty with the model off).

## 2c. Kiến trúc & Cô lập Sandbox

```
Browser ──HTTPS──> Caddy ──> frontend (static, frontend/dist)
                     └─────> API (backend/src/server.js) ──> PostgreSQL
                                                      ▲  judge_jobs (hàng đợi, FOR UPDATE SKIP LOCKED)
                       Worker (backend/src/worker.js) ─┘  verdicts, llm_call_logs
                          │  1. chạy mọi test của lab trong sandbox (biên dịch + chạy)
                          │  2. chỉ khi Accepted: hard rules (code) rồi ConstraintJudge (model)
                          └─> docker run leetkob-sandbox (backend/Dockerfile.sandbox)
```

- **API** nhận bài nộp (`202 queued`) và ghi `submissions` + `judge_jobs` trong một transaction. **Worker** là tiến trình riêng, kéo job bằng `FOR UPDATE SKIP LOCKED`; verdict lưu idempotent (khóa `sha256(submission, constraint)`), nên dừng/bật worker vẫn chỉ có một bộ verdict (luật `Q1`).
- Verdict của worker luôn lưu với `deduction = 0`, chưa có quyết định: không verdict nào của model đổi điểm sinh viên. Verdict chỉ hiện trong review queue của TA (`GET /labs/:labId/review-queue`); chỉ quyết định của TA (`PUT /labs/:labId/review-queue/:verdictId`) mới mang mức trừ, lấy từ ràng buộc. Chưa có Publish, sinh viên chỉ thấy trạng thái bài nộp (FAQ-08). Đầu ra model qua kiểm tra schema (`zod`) và timeout; lỗi thì thành `unsure`.
- **9 giới hạn của sandbox** (`backend/src/modules/grading/service/sandbox-runner.js`, được kiểm bằng 9 bài tấn công `backend/tests/sandbox/attacks/m1`–`m9`, chạy trong CI trên tag `pa3`):
  1. không mạng (`--network none`);
  2. giới hạn CPU (`--ulimit cpu`);
  3. giới hạn thời gian thực, kill **cả container** (`docker rm -f`);
  4. giới hạn RAM + swap bằng nhau (`--memory` = `--memory-swap`);
  5. giới hạn số tiến trình (`--pids-limit`);
  6. giới hạn kích thước output;
  7. user không phải root (`--user 10001:10001`, `--cap-drop ALL`, `no-new-privileges`, rootfs `--read-only`);
  8. không mount thư mục host, không `/var/run/docker.sock` (mã nguồn đi qua stdin dạng base64);
  9. không secret: chỉ truyền các biến `SANDBOX_*`; `LLM_*`, `DATABASE_URL`, `JWT_SECRET` không vào container.
- **Triển khai:** `docker-compose.yml` chạy `postgres`, `migrate`, `api`, `worker`, `caddy` (HTTPS tự động qua `PUBLIC_DOMAIN`, phục vụ cả frontend). Chỉ `worker` được mount Docker socket; `api` thì không. `npm run db:seed` tạo 2 lớp và 5 tài khoản thử.

## 3. Chính sách phân quyền, Secret & Model API Spending Cap

Tuân thủ Tiêu chí 2 về quản lý chi phí và an toàn bảo mật:

- **Phân quyền của AI Agent**: viết rõ thành 3 tầng trong [`AGENTS.md` mục 5](AGENTS.md) — _Run Freely_ (được làm), _Ask First_ (phải hỏi trước), _Never the Agent_ (cấm tuyệt đối).

- **Biến môi trường**: [`.env.example`](.env.example) liệt kê mọi biến dự án đọc, **tất cả để trống giá trị**. Nhóm biến `LLM_*` chỉ tiến trình app đọc; sandbox chỉ nhận nhóm `SANDBOX_*` (giới hạn tài nguyên), không nhận secret nào.

- **Không có secret trong lịch sử Git**: kiểm tra bằng [gitleaks](https://github.com/gitleaks/gitleaks) trên toàn bộ lịch sử mọi nhánh:

  ```bash
  gitleaks detect --source . --log-opts="--all"
  ```

  Kết quả ngày 2026-11-08 (gitleaks 8.18.4): `47 commits scanned … no leaks found`.

  [`.gitleaksignore`](.gitleaksignore) bỏ qua đúng một báo động giả: `Idempotency-Key` ví dụ (một UUID) trong request mẫu của [contract](docs/contract/post-labs-submissions.md), không phải secret. Mọi phát hiện khác vẫn làm lệnh trên báo lỗi.

- **Model Provider & Model được chọn**: OpenCode Go — **DeepSeek V4.1 Flash** (`ocg/deepseek-v4.1-flash`, từ 2026-12-19, vì tài khoản Google của provider `ag/` bị Google trả 403 với mọi model Gemini, cả trên VPS lẫn máy cá nhân; PA#4 dùng `ag/gemini-3.8-flash-tiered`), gọi qua **9router** (router chạy local, endpoint kiểu OpenAI ở `LLM_BASE_URL`, mặc định `http://127.0.0.1:20128/v1`), cấu hình qua biến `LLM_MODEL`. Ban đầu nhóm ghi Gemini 1.5 Flash (bị Google tắt từ tháng 9/2025), sau đó là Gemini 3.6 Flash; PA#3–PA#4 dùng Gemini 3.8 Flash qua 9router; từ 2026-12-19 dùng DeepSeek V4.1 Flash qua provider OpenCode Go của 9router (nhóm đã xem lại và chấp nhận điều khoản OpenCode Go).

- **Spending cap**: từ 2026-12-19 model chạy trên gói thuê bao **OpenCode Go** (phí cố định theo tháng, có hạn mức dùng, không tính tiền theo token); để call log và cost cap theo lab vẫn có số, `.env` đặt giá theo bảng giá OpenCode Zen ngày 2026-12-19: `LLM_INPUT_USD_PER_MTOK=0.12`, `LLM_OUTPUT_USD_PER_MTOK=0.48`. PA#3–PA#4: provider `ag/` của 9router là gói **miễn phí, 0 USD** (Thế Vinh xác nhận ngày 2026-11-25), không gắn phương thức thanh toán nào. Key được tạo trong dashboard 9router và chỉ nằm trong `.env` trên máy chạy app. PA#2 dùng key Google AI Studio Free tier, không gắn billing ([ảnh dashboard](docs/tasks/PA2/submission/assets/provider-dashboard.png)). Nếu sau này đổi sang provider tính phí, phải đặt cap dạng số trên provider và cập nhật mục này **trước** khi dùng.

- **Chi phí một lab (80 bài nộp)**: đo từ lần chạy thật trên dev set ([call log](docs/tasks/PA3/submission/dev-run/call-log.jsonl), 47 bài, 39 lần gọi; 8 bài chỉ có ràng buộc ban list nên hard rules quyết, không gọi model): 117.330 token vào + 1.906 token ra, trung bình **2.496,4 vào + 40,6 ra mỗi bài**. Một lab 80 bài ≈ 80 × 2.496,4 = **199.711 token vào** và 80 × 40,6 = **3.244 token ra**. Chi phí = 199.711 × giá_vào/10⁶ + 3.244 × giá_ra/10⁶ = **0 USD** vì provider `ag/` miễn phí (giá = 0). Với giá OpenCode Zen của DeepSeek V4.1 Flash (0,12 / 0,48 USD mỗi 1M token) cùng số token đó: 199.711 × 0,12/10⁶ + 3.244 × 0,48/10⁶ ≈ **0,026 USD** một lab (ước tính bằng số token Gemini); số đo thực tế với `ocg/deepseek-v4.1-flash` ở PA#5 Run #2 là **$0.0433824 / 80 bài** (~`$0.00054228`/bài, xem [`load/RESULT.md`](load/RESULT.md)). Khoảng 2.000 token vào mỗi lần gọi do 9router tự thêm. Nếu có giá, đặt `LLM_INPUT_USD_PER_MTOK` / `LLM_OUTPUT_USD_PER_MTOK` thì call log tự tính chi phí từng lần gọi. Giới hạn chi phí theo lab (`LLM_COST_CAP_PER_LAB_USD`) **đã được cài** (commit `973206f`, áp dụng trong worker và CLI checker); ngưỡng khuyến nghị cho production là **`0.25`** USD/lab (~5,8× chi phí 1 burst 80 bài thật, tương đương ~460 bài nộp/lab; khi demo guardrail `G4` trực tiếp có thể hạ tạm xuống `0.001`).

- **Cô lập Sandbox**: Toàn bộ tiến trình chạy mã nguồn sinh viên trong sandbox hoàn toàn **không có quyền truy cập Internet** và **không nhận bất kỳ API secret nào** trong biến môi trường cũng như hệ thống tập tin.

## 4. Cấu trúc tài liệu & Chỉ dẫn dành cho AI Agents

Dự án áp dụng quy chuẩn quản lý mã nguồn có sự hỗ trợ của AI, được phân tách minh bạch thành các tài liệu tại thư mục gốc và thư mục `docs/`:

- `AGENTS.md`: Chứa các quy tắc nền tảng chung gồm 5 mục: Stack, Commands, Conventions, Never, và Permission Boundaries. **Mọi Coding Agent bắt buộc phải đọc file này trước tiên.**

- `CLAUDE.md`: Chỉ dẫn bổ sung dành riêng cho Claude Code; dòng đầu `@AGENTS.md` nạp luật chung trước.

- `.github/copilot-instructions.md`: Chỉ dẫn bổ sung cho GitHub Copilot (yêu cầu đọc `AGENTS.md` trước).

- `docs/contract/post-labs-submissions.md`: Bản đặc tả chi tiết hợp đồng của endpoint được chọn, tuân thủ tiêu chuẩn RFC 9457 Problem Details và quy tắc Idempotency.

- `docs/tasks/`: Thư mục quản lý toàn bộ tài liệu cho các bài tập thực hành (PA):
  - `PA-template/`: Bản mẫu chuẩn hóa phân chia 3 thư mục con: `context/` (nhật ký làm việc hàng ngày), `task/` (đề bài, rubric, checklist), và `submission/` (kết quả nộp bài).
  - `PA2/`: Lưu trữ toàn bộ tài liệu PA#2 (bao gồm `docs/tasks/PA2/submission/PA2.md`, `SELF_ASSESSMENT_REPORT.md` và các ảnh chụp minh chứng).
  - `PA3/`: Tài liệu, checklist và nhật ký ngữ cảnh triển khai cho PA#3 (Prototype với LLM Feature Running).

- `AI-LOG.md`: Nhật ký ghi lại các quyết định chấp thuận, chỉnh sửa (Changed) hoặc bác bỏ (Rejected) đề xuất của AI trong quá trình thiết lập harness và quality gate.

# Repository structure:

```Plaintext
LeeTKOB/
├── .github/
│   ├── copilot-instructions.md      # Quy tắc cụ thể nếu sử dụng Copilot làm Coding Agent
│   └── workflows/
│       └── ci.yml                   # (Tiêu chí 3, 4) Pipeline CI chặn merge, chạy 1 lệnh duy nhất cho lint/format/typecheck/test
├── docs/
│   ├── LeeTKOB — class project brief.md # Đề bài & tài liệu tổng quan dự án môn học
│   ├── SELF_ASSESSMENT_REPORT template.md # Bản mẫu báo cáo tự đánh giá
│   ├── contract/
│   │   └── post-labs-submissions.md # (Tiêu chí 5) Hợp đồng chi tiết endpoint POST /labs/:labId/submissions (RFC 9457 & Idempotency)
│   └── tasks/                       # Quản lý tài liệu theo từng kỳ Practical Assignment (PA)
│       ├── PA-template/             # Template mẫu cho các kỳ PA (context, task, submission)
│       ├── PA2/                     # Tài liệu & kết quả bàn giao PA#2 (Harness & Quality Gate)
│       │   ├── context/             # Ghi nhận ngữ cảnh làm việc của các thành viên (QuangVinh.md, TheVinh.md)
│       │   ├── submission/          # File nộp bài (PA2.md, SELF_ASSESSMENT_REPORT.md, assets/)
│       │   └── task/                # Đề bài, rubric và checklist của PA#2
│       └── PA3/                     # Tài liệu đang triển khai cho PA#3 (Prototype with LLM Feature Running)
│           ├── context/             # Nhật ký ngữ cảnh (context-dd-mm.md) theo quy định AGENTS.md
│           ├── submission/          # Bản mẫu báo cáo tự đánh giá PA#3
│           └── task/                # Rubric và checklist thực thi PA#3
├── backend/                         # npm workspace `leetkob-backend`
│   ├── eval/
│   │   ├── dev-set/                 # Dev set của giảng viên, giữ nguyên từng byte (không sửa)
│   │   └── custom-cases/            # Ca eval tự tạo (cùng layout), có trap và injection
│   ├── migrations/                  # SQL cho node-pg-migrate (schema, class_staff)
│   ├── scripts/
│   │   └── seed-pa3.js              # `npm run db:seed`: 2 lớp + 5 tài khoản thử (idempotent)
│   ├── src/
│   │   ├── app.js                   # Gắn request context, router, error handler
│   │   ├── checker.js               # Lệnh checker CLI (MODEL_OFF=1)
│   │   ├── config.js
│   │   ├── container.js             # Composition root: API và worker
│   │   ├── server.js                # Tiến trình API
│   │   ├── worker.js                # Tiến trình worker (hàng đợi + sandbox)
│   │   ├── middlewares/             # auth, role, json body, idempotency key, request context, error handler
│   │   ├── modules/
│   │   │   ├── auth/                # controller / repository / service
│   │   │   ├── grading/             # hard rules, tokenizer, sanitize, ConstraintJudge, sandbox-runner, worker, hàng đợi judge_jobs
│   │   │   ├── labs/                # controller / repository / service
│   │   │   └── submissions/         # controller / repository / service
│   │   └── shared/
│   │       ├── db.js
│   │       ├── problems.js
│   │       └── validation.js
│   ├── tests/
│   │   ├── auth/  config.test.js  contract/  grading/  labs/  middlewares/
│   │   └── sandbox/                 # 9 bài tấn công M1–M9 (attacks/*.cpp) + test
│   ├── Dockerfile.app               # Image api/worker (build từ thư mục gốc)
│   ├── Dockerfile.checker           # Image checker CLI (build từ thư mục gốc)
│   ├── Dockerfile.sandbox           # Image sandbox (g++, user không root)
│   ├── eslint.config.js             # (Tiêu chí 3) ESLint flat config, gồm luật phân tầng
│   ├── package.json                 # Scripts dev / worker / db:* / lint / typecheck / test
│   └── tsconfig.json                # (Tiêu chí 3) Type check JS bằng tsc --checkJs
├── frontend/                        # npm workspace `leetkob-frontend` (Vite + React 19, JS + JSDoc)
│   ├── src/
│   │   ├── app/                     # router.jsx, providers/, layout/ (AppShell), pages/ (home, 404)
│   │   ├── features/<feature>/      # auth, labs, submissions, review-queue, publish; mỗi feature chia
│   │   │                            #   api/ pages/ components/ hooks/ context/ lib/ (chỉ tạo thư mục cần dùng)
│   │   ├── shared/                  # api/ (client RFC 9457), ui/ (shadcn), components/, hooks/, lib/
│   │   └── index.css                # Design tokens, marker, dark mode
│   ├── Dockerfile                   # Build frontend vào image Caddy (build từ thư mục gốc)
│   ├── eslint.config.js
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.js               # Dev proxy /api -> backend
├── Caddyfile                        # Reverse proxy HTTPS: /api/* -> backend, còn lại -> frontend
├── docker-compose.yml               # postgres, migrate, api, worker, caddy (+ frontend), 9router
├── .env.example                     # (Tiêu chí 2) Liệt kê mọi biến môi trường, tuyệt đối bỏ trống giá trị
├── .gitignore                       # Đảm bảo bỏ qua file .env, node_modules để không lọt secret vào Git
├── .gitleaksignore                  # Bỏ qua false positive cho công cụ quét secret gitleaks
├── .prettierignore                  # Bỏ qua các file tài liệu khi chạy Prettier format
├── .prettierrc.json                 # (Tiêu chí 3) Cấu hình Prettier (.prettierignore: bỏ qua tài liệu đề bài)
├── AGENTS.md                        # (Tiêu chí 1, 2) Quy tắc chung cho mọi Coding Agent: stack, commands, conventions, never + phân quyền 3 tầng
├── AI-LOG.md                        # (Tiêu chí 7) Ghi chú các công cụ AI đã dùng và các quyết định Changed/Rejected thực tế
├── CLAUDE.md                        # Quy tắc riêng cho Claude Code (import AGENTS.md bằng @AGENTS.md)
├── package.json                     # (Tiêu chí 3) npm workspaces + scripts điều phối (lint / format:check / typecheck / test / check)
├── package-lock.json                # Khóa phiên bản cho cả hai workspace
├── PA3.md                           # Bài nộp PA#3 (URL public, tài khoản, CI, checker, dev-run, video)
├── PA3-SELF_ASSESSMENT_REPORT.md    # Tự đánh giá PA#3
└── README.md                        # Hướng dẫn setup, chạy các lệnh check đồng nhất và cấu trúc dự án
```

---
