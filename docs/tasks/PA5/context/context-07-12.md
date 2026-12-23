# PA5 context — 07/12

1. Install UI design skills and scaffold the web client — Quang Vinh / Claude Code

   - Installed the agent skills `web-design-guidelines` (vercel-labs/agent-skills) and `ui-ux-pro-max` (nextlevelbuilder/ui-ux-pro-max-skill) at user level. Nothing in the repository depends on them.
   - Created `web/` on `feat/web-frontend`: Vite 8 + React 19 in JavaScript with JSDoc (`checkJs` strict), React Router 8, TanStack Query 5, Tailwind CSS 4, ESLint 10, Prettier 3, TypeScript 7 for `tsc --noEmit`.
   - `web/src/shared/api/client.js` sends the bearer token and `Idempotency-Key` and turns every non-2xx answer into a `ProblemError` (RFC 9457 slug). Features `auth`, `labs`, `submissions`, `review-queue` and `publish` have one API function per endpoint in `docs/contract/` and skeleton pages. Submission status is polled until `judged` or `failed`.
   - Root wiring: ESLint ignores `web/**`; `.prettierignore` ignores `web/dist/`; `.dockerignore` ignores `web/node_modules` and `web/dist`. `Dockerfile.web` builds `web/` into a Caddy image; `docker-compose.yml` builds the `caddy` service from it. `Caddyfile` sends `/api/*` (prefix stripped) to the API, serves web files, serves `index.html` to browser page loads, and keeps every other request going to the API at the root.
   - Checked: `web` `npm run check` passed (lint, format, typecheck, 12 tests) and `npm run build` succeeded; root `npm run check` passed (270 tests). A local Caddy smoke run with the built image and a fake API returned the API for `/api/labs/l1` and for `/labs/l1` with `Accept: application/json`, `index.html` for `/labs/l1` with `Accept: text/html`, and the JS bundle with 200. The Vite dev proxy stripped `/api` and kept the `Authorization` header.
   - Not done: the CI `quality` job does not run `web` checks yet (CI change needs approval, AGENTS.md Tier 2); there is no `GET /labs` list endpoint, so the home page opens a lab by id; shadcn/ui and the code viewer are left for the UI step.

2. Split the repository into `backend/` and `frontend/` — Quang Vinh / Claude Code

   - Asked for: rename the layout to `backend/` and `frontend/` (option 2: move the backend out of the root too).
   - `git mv` of `src/`, `tests/`, `migrations/`, `scripts/`, `eval/`, `package.json`, `tsconfig.json`, `eslint.config.js` and the three backend Dockerfiles into `backend/`; `web/` became `frontend/` and `Dockerfile.web` became `frontend/Dockerfile`. `eval/` moved with the tests because they resolve `src/` and `eval/` from the package root (`new URL('../../', import.meta.url)`), so no test line changed. `eval.mjs` and `labels.jsonl` keep SHA-256 `c836edd8713521bb` / `262cda7b0ef5612e`.
   - Root `package.json` is now npm workspaces (`backend`, `frontend`) with one root lockfile; `npm ci` and `npm run check` at the root cover both. Root scripts `dev`, `worker`, `db:migrate`, `db:seed` forward to `backend`; `dev:frontend` and `build` to `frontend`. Prettier stays at the root.
   - Docker builds use the root as context (shared lockfile) and `npm ci -w <workspace>`; images run from `/app/backend`. `docker-compose.yml` points to `backend/Dockerfile.app` and `frontend/Dockerfile`; `migrate` calls `/app/node_modules/.bin/node-pg-migrate` (hoisted).
   - CI (`.github/workflows/ci.yml`, Tier 2, approved by the user): sandbox job builds `backend/Dockerfile.sandbox` and runs the attack test in `backend/`; eval-gate calls `backend/src/checker.js` and `backend/eval/...`. Job names `quality`, `sandbox`, `eval-gate` unchanged. `CODEOWNERS` now protects `/backend/tests/` and `/backend/eval/`; `.gitleaksignore` adds the moved `backend/tests/config.test.js` finding.
   - Updated living docs: `README.md`, `AGENTS.md`, `CLAUDE.md`, `docs/architecture.md`, `backend/src/README.md`, the test link in `docs/contract/post-labs-submissions.md`. Submitted PA records (`PA2.md`–`PA4.md`, self-assessments, `docs/tasks/PA2`–`PA4`, older AI-LOG entries) keep the old paths on purpose.
   - The CI `quality` job now covers the frontend too, since the root `npm run check` runs both workspaces (supersedes the "not done" note in item 1).
   - Checked: root `npm run check` passed (backend 270 tests, frontend 12) at the time of item 2. Built `api`, `worker`, `checker`, `sandbox` and `frontend` images; the API image has no dev or frontend packages; the checker image ran on `backend/eval/custom-cases`; `node-pg-migrate` resolves in the API image; `docker compose config` is valid; sandbox attacks 21/21 with `SANDBOX_DOCKER=1`; Caddy smoke run still routes `/api/*`, browser pages and root API paths. The eval-gate commands run from the root with `MODEL_OFF=1`.

3. Build the web UI — Quang Vinh / Claude Code

   - Asked for: build the UI now, after researching modern, youthful web design, and apply the installed skills.
   - Direction: light lilac paper with one action colour (grape `#5a3ff0`); mint, coral and lemon are kept for pass, violation and unsure as a TA's highlighter on printed code. The signature is a highlighter stroke that swipes behind an evidence line. Fonts self-hosted: Bricolage Grotesque (display), Instrument Sans (body), JetBrains Mono (code, ligatures off). Dark mode follows the system. `ui-ux-pro-max` suggested a dark slate + green palette; not used because it reads as a generic dev-tool look.
   - Dependencies added to `frontend/` (Tier 2, approved by the user's request to build the UI with shadcn): `@base-ui/react`, `class-variance-authority`, `cn`, `lucide-react`, `@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/instrument-sans`, `@fontsource-variable/jetbrains-mono`, `tw-animate-css`.
   - Screens: sign in (hero with an example caught `std::sort`); home (recent labs, open by id); lab (statement, rules with deductions, submit form with byte counter for students, review link for staff); submission status (4-step tracker, polling, deduction once published); create lab (basics, tests, rules); review queue (filter, list, code with evidence lines, Pass/Violation with keys J/K/P/V, filter and open verdict in the URL); publish dialog with totals.
   - `web-design-guidelines` pass applied: `theme-color` meta, `touch-action: manipulation`, `translate="no"` on code and the wordmark, scroll margins on code lines under the sticky decision bar, `overscroll-contain` and max height on the dialog, `beforeunload` warning for an unsent solution or unsaved lab, `content-visibility` on queue rows, deep links for the queue. Staff routes are lazy-loaded (main bundle 432 KB, under Vite's 500 KB warning).
   - Checked: root `npm run check` passed (lint, format, typecheck; backend 270 tests, frontend 32). Screens were checked in Chrome through Playwright against a local fake API with contract-shaped fixtures (outside the repo), in light, dark and 390 px mobile widths.
   - Not done: no end-to-end test against the real API; the UI text is English only.

### Frontend usability review

- Rewrote the sign-in introduction and shortened the merge sort example to show a pending TA review.
- Hid the duplicate New lab header link below 375 px and moved lab entry above empty history on narrow screens.
- Ignored repeated P and V keydown events when recording review decisions.

- Configured the backend development command to load the optional workspace-local environment file for the local API and seeded database.

4. Split each frontend feature into role folders — Quang Vinh / Claude Code

   - Asked for: the frontend tree was hard to read with every file of a feature in one folder; give related files their own folders, as the backend does.
   - Each feature now has `api/`, `pages/`, `components/`, `hooks/`, `context/` and `lib/` (only the ones it needs); `app/` has `router.jsx`, `providers/`, `layout/` and `pages/`. Imports were rewritten; no behaviour changed.
   - Split the two longest pages: `ReviewQueuePage.jsx` (519 → 228 lines) into `QueueFilter`, `QueueRow`, `QueueStates`, `ReviewProgress`, `VerdictDetail` and the hooks `use-queue-url`, `use-review-keys`; the `Section` and `Field` helpers of `CreateLabPage.jsx` into `components/FormSection.jsx`.
   - Removed the Vite template favicon (`frontend/public/favicon.svg`); `index.html` declares an empty icon (`data:,`) so browsers do not request `/favicon.ico`.
   - Updated `AGENTS.md` section 6, `docs/architecture.md` section 8 and the `README.md` tree.
