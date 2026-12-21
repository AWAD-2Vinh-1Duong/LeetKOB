# AGENTS.md — LeeTKOB rules for coding agents

Read this before touching the LeeTKOB grading harness. Tool-specific files (`CLAUDE.md`, `.github/copilot-instructions.md`) only add to it.

- Each change must be reported in each file `context-dd-mm` in `LeetKOB/docs/tasks/PA-<number>/context` based on the PA number which you are working on.

## 1. Stack

- Node.js 22 LTS, ESM, JavaScript with JSDoc and strict `checkJs`; no other language, npm only.
- npm workspaces: `backend/` (API, worker, checker, migrations, tests, `backend/eval/`) and `frontend/` (web client), one `package-lock.json` at the root.
- Backend: Express 5 in one process, code grouped by feature under `backend/src/modules/` with HTTP middleware in `backend/src/middlewares/`; layers and rules are in section 6 and `docs/architecture.md`.
- Frontend: Vite + React 19, React Router, TanStack Query, Tailwind CSS 4; it calls the API only through `frontend/src/shared/api/client.js` (`docs/architecture.md` section 8).
- `zod` validation, JWT with `jose`, passwords hashed with `scrypt` from `node:crypto`.
- Tests: `node:test` + `supertest`. Lint/format: ESLint 10 flat config + Prettier 3.
- PostgreSQL 16 via `pg` and plain SQL, migrations with `node-pg-migrate`; job queue in a table claimed with `FOR UPDATE SKIP LOCKED`; `pino` logging with request IDs.
- Sandbox: own Docker runner meeting section 4. LLM: `ConstraintJudge` adapter, DeepSeek V4.1 Flash (`ocg/deepseek-v4.1-flash`, the OpenCode Go provider in 9router; the Google account behind `ag/` Gemini 3.8 Flash answers 403 since 2026-12-19) through a 9router OpenAI-compatible endpoint (`LLM_BASE_URL`), model set by `LLM_MODEL`.

## 2. Commands

Run them from the repository root. Local and CI run the same commands. `npm run check` runs all four in order, for both workspaces.

- `npm run lint` · `npm run format:check` · `npm run typecheck` · `npm test`
- `npm run format` fixes formatting.
- `npm run dev` starts the backend in development mode (`node --watch src/server.js` in `backend/`); `npm run dev:frontend` starts the Vite dev server.
- `npm run db:migrate` runs database migrations with `node-pg-migrate`.
- One workspace only: `npm run <script> -w backend` or `-w frontend`.

## 3. Conventions

- Every HTTP error is RFC 9457 problem details (`type`, `title`, `status`, `detail`, `instance`), `type` = `https://leettkob.dev/problems/<slug>` with the slug declared in the endpoint contract. Never ad-hoc `{ code, message }`.
- Mutations (submit, publish) honour an `Idempotency-Key`, stored with a unique index by the repository. Lists and queues page with cursors.
- Named exports only; the one exception is a tool config loaded by default export (`eslint.config.js`, `vite.config.js`). No `console.log` in `backend/src/` or `frontend/src/`.
- Commits: Conventional Commits `<type>(<scope>): <summary>`, ≤ 72 chars, imperative, no final period. Types `feat fix test ci docs chore refactor`; scopes `contract submissions sandbox auth rules`. Never "update code" or "fix bug".
- Branches: `feat/*`, `test/*`, `fix/*`, `gate/*`. Newest `AI-LOG.md` entry goes on top.
- **Deliberate breaks only on `gate/*`.** A lint-breaking line meant for `gate/ci-test` landed on `main` in `cfcb089`; run `git branch --show-current` before committing a deliberate failure.
- **Verify before claiming.** The 2026-10-30 AI-LOG entry said `ci.yml` was added, but the file was empty. Open a file or workflow before saying it exists or works, and check a CI step can fail.

## 4. Never

- Never expose the model API key, database credentials or any `.env` value to the sandbox: not its environment, filesystem, image, or anything the compiler can `#include`.
- Never relax the sandbox baselines: no network (`--network none`); limits on CPU time, wall time (killing container, not just child process), memory + swap (always read back allocated memory in test to prevent compiler `-O2` elimination), processes (`pids-limit`), and output size; non-root user (`geteuid() != 0`); no host mounts; no Docker socket (`/var/run/docker.sock`); no `--privileged` or `--env-file`.
- Never call a real model in unit tests, contract tests, or the `quality` CI job; those must run offline with stubs or recorded fixtures. Real model calls in CI are permitted only in the dedicated `eval-gate` job using repository secrets (never exposed to fork PRs).
- Never edit a test, an eval case, a label, or a threshold in `eval.mjs` to make a check pass. Change the code.
- Never edit `eval.mjs` (SHA-256 starts `c836edd8713521bb`), `labels.jsonl` (SHA-256 starts `262cda7b0ef5612e`), or any dev-set `.cpp` file.
- Never edit labels, `.cpp` files, or tags in `backend/eval/custom-cases/` (or `backend/eval/dev-set/`) to make a red CI eval gate pass; fix the checker instead.
- Never commit `marking.env` to Git or pack it inside the submission `.zip` archive.
- Never write a guardrail test that still passes when the guardrail code is removed.
- Never hardcode dev-set problem IDs (such as `sort-merge/s05`) or quote dev-set code in prompts or hard rules.
- Never allow a model verdict to alter student marks directly without explicit TA review in the Review Queue (Zero-Tolerance syllabus rule).
- Never use model output without schema validation and timeout checks (falling back to `unsure`).
- Never fake a dev-set run: committed `call-log.jsonl` must contain genuine provider request IDs, models, tokens, latency, and cost per call.
- Never make a CI step pass silently (`|| true`, `continue-on-error`, an empty workflow).
- Never push to `main`; everything goes through a pull request with the required `quality` check green.

## 5. Permissions

Tier 3 overrides Tiers 1 and 2.

- **Tier 1, run freely:** read and search files; `git status`, `git diff`; the commands in section 2.
- **Tier 2, ask first:** `git push` or opening a pull request; adding, updating or removing a dependency; writing a migration; changing CI configuration.
- **Tier 3, never (a human does it):** migrating the production database; deploy or rollback; deleting records, dropping tables or rotating keys; sending email or charging users; reading, printing, editing, or committing `.env` or `marking.env`, or copying a secret into code, a commit, a log, a chat or `AI-LOG.md`; changing the provider's spending cap or billing.

## 6. Code layout

Full rules and the "add a feature" checklist: `docs/architecture.md`. ESLint enforces the layer rules; do not disable them.

- A backend feature lives in `backend/src/modules/<module>/`. Put `<feature>.routes.js` and `<feature>.controller.js` in `controller/`, `<feature>.service.js` in `service/`, and the repository interface and implementations in `repository/`. HTTP middleware lives in `backend/src/middlewares/`.
- Routes map paths and middleware. Controllers validate the body with zod and `parseBody` and call services. Services hold business rules and checks that need data. Middleware handles HTTP checks that need no data. Repositories store and read data.
- Only `backend/src/container.js` builds repositories, services and controllers, and picks PostgreSQL or in-memory. Only it imports a concrete repository. A class never builds its collaborators or reads `process.env`.
- Throw `ProblemError` for known errors. `backend/src/middlewares/error-handler.middleware.js` turns them into RFC 9457 responses. A response for "exists but not yours" is the same 404 as for "does not exist".
- Start work by writing the contract in `docs/contract/` and the tests in `backend/tests/<feature>/`, then the code.
- A frontend feature lives in `frontend/src/features/<feature>/`, split by role: `api/<feature>.api.js` (one function per contract endpoint), `pages/`, `components/`, `hooks/`, `context/`, and `lib/` for pure helpers with a `*.test.js` beside them; create only the folders a feature needs (`docs/architecture.md` section 8). `frontend/src/shared/` never imports a feature.
