# PR #16 — the brief given to the assistant

Evidence for W1.1 in [`SELF_ASSESSMENT_REPORT.md`](../../../SELF_ASSESSMENT_REPORT.md). Pull request: [#16](https://github.com/AWAD-2Vinh-1Duong/LeetKOB/pull/16).

- **Who:** Quang Vinh (`23120202`) sent it to Codex (model `gpt-6.2-sol`). Claude Code drafted the text at Quang Vinh's request, after the architecture discussion recorded in `AI-LOG.md` (2026-11-24).
- **When:** 2026-11-24 13:47:50 (UTC+7). The first code commit, `b154004`, came at 13:52:43 and the last of the six, `e90f102`, at 13:56:25.
- **Source:** copied unchanged on 2026-12-31 from the local Codex session file `rollout-2026-11-24T13-32-13-01a20c41-4269-79c1-94eb-438956480925.jsonl`. The session file itself is not in the repository.

## What happened after the brief

1. Codex stopped at the first check, because the working tree was not clean (`AGENTS.md`, `context-24-11.md` and `docs/architecture.md`). It had changed nothing.
2. Quang Vinh replied: "bạn commit xong rồi làm luôn giúp tôi" (commit that, then go ahead). Codex committed those three documents as `6213d6c`, the commit before the change.
3. The baseline was 139/139 tests. The two new contract tests then failed as expected (400 and 413 instead of 403) and were committed as `b154004`.
4. Quang Vinh interrupted the turn once and resumed it with "continue".
5. Codex finished the four phases with 146/146 tests: the 139 old ones, 2 contract tests and 5 middleware tests.

Paths in the brief are the ones from that day. The backend moved to `backend/` later, in PA#5.

## The brief, verbatim

````text
You are refactoring the LeeTKOB repository (Node 22, ESM, Express 5, JSDoc + checkJs). Read `AGENTS.md`, `CLAUDE.md` and `docs/architecture.md` first; their rules apply to everything below. Reply to me in Vietnamese; code, identifiers, commit messages and docs stay in English.

## Goal

1. Fix one contract bug (Phase 1).
2. Move the code into `src/modules/<module>/{controller,service,repository}/` and put every HTTP middleware into its own folder `src/middlewares/` (Phases 2–3).
3. Enforce the new layout with ESLint and update the docs (Phase 4).

Behaviour must not change except for the Phase 1 bug. No test assertion may change; only import paths in tests may change, plus the new tests in Phase 1.

## Before you start (stop if any check fails)

- `git status` must be clean. If it is not, STOP and ask me to commit first. Do not stash, reset or discard anything.
- Run `npm test` without `DATABASE_URL` and write down the counts. Baseline: 139 tests, 139 pass, 0 fail.
- Create the branch from the current branch: `git switch -c fix/submission-check-order`.

## Phase 1: fix the order of checks on POST /labs/:labId/submissions

The bug: `docs/contract/post-labs-submissions.md`, section "Order of checks", says `403 forbidden-role` comes before `413 payload-too-large` and before `400 validation-error` for an unparsable body. The code runs `express.json` before the role check in the controller, so a TA who sends malformed JSON gets 400 and a TA who sends 300 KB gets 413. Both must get 403.

Step 1.1, test first, in its own commit:
- In `tests/contract/post-labs-submissions.test.js`, next to the existing `role ${role} gives 403 forbidden-role` tests, add two tests using the file's own helpers (`setup`, `token`, `assertProblem`):
  - a `ta` with a valid Idempotency-Key and body `'{"language": "cpp",'` (Content-Type application/json) gets 403 `forbidden-role`, title `Only students may submit`;
  - an `admin` with a JSON body larger than 256 KB gets 403 `forbidden-role`, same title.
- `assertProblem` must check `type`, `title` and `status`, not only the status code.
- Run `npm test`: exactly these 2 new tests fail. If anything else fails, STOP.
- Run `npm run format`, then commit: `test(contract): require 403 before body errors for staff`

Step 1.2, code:
- Create `src/middlewares/require-role.middleware.js`:
  ```js
  import { ProblemError } from '../shared/problems.js';
  /**
   * Rejects a caller whose role is not listed. Use it only for checks that need no data;
   * "may this TA see this lab" belongs in a service.
   * @param {{ roles: Array<'admin' | 'ta' | 'student'>,
   *           slug: import('../shared/problems.js').ProblemSlug,
   *           detail: (role: string) => string }} opts
   * @returns {import('express').RequestHandler}
   */
  export function requireRole({ roles, slug, detail }) {
    return (req, res, next) => {
      const { role } = res.locals.user;
      if (!roles.includes(role)) throw new ProblemError(slug, detail(role));
      next();
    };
  }
  ```
- Create `src/middlewares/json-body.middleware.js` exporting `jsonBody({ limit })`, which returns `express.json({ limit, strict: false })`.
- Create `src/middlewares/index.js`, which re-exports both (named exports only).
- In `src/submissions/submissions.routes.js`, the POST route becomes: `requireAuth`, then `requireRole({ roles: ['student'], slug: 'forbidden-role', detail: (role) => \`Role "${role}" cannot submit.\` })`, then `jsonBody({ limit: '256kb' })`, then `controller.create`.
- Delete the role check from `submissions.controller.js`.
- Do NOT use `requireRole` on any other route. `GET /labs/:labId/review-queue` must check the lab first (404) and the role second (403), per `docs/contract/auth-and-lab-access.md`. Leave that check in `LabService.openReviewQueue`. Leave `POST /labs` and its `assertStaff` calls as they are.
- `npm run format`, then `npm run check`: everything green, 141 tests.
- If the oversized-body test is flaky (EPIPE or ECONNRESET), STOP and report it. Do not weaken the test.
- Commit: `fix(submissions): check role before parsing the body`

## Phase 2: move files (git mv only, no logic changes)

Create `feat/module-layout` from the current branch. Use `git mv` for every move so history follows the files. Then fix the import paths in `src/` and `tests/`. Keep every file name, including its `.service.js` / `.controller.js` / `.routes.js` / `.repository*.js` suffix: the ESLint rules match those suffixes.

| From                                     | To                                                     |
| ---------------------------------------- | ------------------------------------------------------ |
| `src/auth/auth.controller.js`            | `src/modules/auth/controller/auth.controller.js`       |
| `src/auth/auth.routes.js`                | `src/modules/auth/controller/auth.routes.js`           |
| `src/auth/auth.service.js`               | `src/modules/auth/service/auth.service.js`             |
| `src/auth/passwords.js`                  | `src/modules/auth/service/passwords.js`                |
| `src/auth/roles.js`                      | `src/modules/auth/service/roles.js`                    |
| `src/auth/tokens.js`                     | `src/modules/auth/service/tokens.js`                   |
| `src/auth/users.repository*.js` (3)      | `src/modules/auth/repository/`                         |
| `src/auth/auth.middleware.js`            | `src/middlewares/require-auth.middleware.js`           |
| `src/labs/labs.controller.js`, `labs.routes.js` | `src/modules/labs/controller/`                  |
| `src/labs/labs.service.js`               | `src/modules/labs/service/`                            |
| `src/labs/labs.repository*.js` (3)       | `src/modules/labs/repository/`                         |
| `src/submissions/submissions.controller.js`, `.routes.js` | `src/modules/submissions/controller/` |
| `src/submissions/submissions.service.js` | `src/modules/submissions/service/`                     |
| `src/submissions/submissions.repository*.js` (3) | `src/modules/submissions/repository/`          |
| `src/rules/cpp-tokens.js`, `hard-rules.js` | `src/modules/grading/service/`                       |
| `src/shared/request-context.js`          | `src/middlewares/request-context.middleware.js`        |
| `src/shared/error-handler.js`            | `src/middlewares/error-handler.middleware.js`          |
| `tests/rules/hard-rules.test.js`         | `tests/grading/hard-rules.test.js`                     |

These stay where they are: `src/server.js`, `src/app.js`, `src/config.js`, `src/container.js`, `src/shared/{problems,validation,db}.js`.

- Remove the empty `src/auth`, `src/labs`, `src/submissions` and `src/rules` folders. Do not create folders for future modules (`classes`, `reviews`).
- Add the moved middlewares to `src/middlewares/index.js`.
- `npm run format`, then `npm run check`: green, 141 tests, the same test names as before.
- Commit: `refactor(submissions): move features into modules with layer folders`

## Phase 3: make the middlewares thin

- Token checking is auth logic. In `src/modules/auth/service/tokens.js`, add `export async function verifyToken(token, { secret })`. It returns `{ id, role }` or throws `ProblemError('unauthenticated', ...)`. Move the `jwtVerify` call, the `ROLES` set and the `sub`/`role` checks there from `require-auth.middleware.js`, keeping the same detail strings. Move the `AuthUser` typedef into `tokens.js` as well.
- `require-auth.middleware.js` exports `createRequireAuth({ secret })`. It only reads the `Authorization` header, throws `'A bearer token is required.'` when the header is missing or not `Bearer`, calls `verifyToken`, sets `res.locals.user` and calls `next()`. Rename it everywhere it is used (`container.js`).
- Create `src/middlewares/idempotency-key.middleware.js` exporting `requireIdempotencyKey`. Move the `IDEMPOTENCY_KEY` regex and the `idempotency-key-missing` check out of `submissions.controller.js` without changing them. It sets `res.locals.idempotencyKey`.
- The POST submissions route becomes `requireAuth`, `requireRole(...)`, `jsonBody(...)`, `requireIdempotencyKey`, `controller.create`. That is steps 1–4 of the contract's "Order of checks"; add a one-line comment on each that names its step. The controller reads `res.locals.idempotencyKey`.
- Add unit tests in `tests/middlewares/` (node:test, a tiny express app with supertest, no network, no DB) for `requireRole` and `requireIdempotencyKey`. They must assert the RFC 9457 body.
- `npm run format`, then `npm run check`: green, and the test count has grown only by the new tests.
- Commit: `refactor(auth): extract http middlewares into src/middlewares`

## Phase 4: lint rules and docs

- In `eslint.config.js`, add a block for `src/middlewares/**/*.js` that forbids `**/*.service.js`, `**/*.repository*.js`, `**/*.controller.js`, `**/*.routes.js` and the package `pg`. Write it the same way as the other blocks, using `restrict(...)`. Update the `ignores` paths that changed.
- Prove the rule bites: add a temporary `import` of a service inside a middleware, run `npm run lint` and confirm it fails. Then remove the import and confirm lint is green again. Do not commit the temporary line.
- `npm run format`, `npm run check`, then commit: `chore(rules): enforce middleware layer boundaries with eslint`
- Docs. `grep -rn "src/" README.md AGENTS.md docs/architecture.md CLAUDE.md` and fix every path that moved:
  - `docs/architecture.md`: the layout tree, a `middleware` row in both layer tables, the "one request" diagram (`requireAuth -> requireRole -> jsonBody -> controller`), the rule "checks that need no data go in a middleware, checks that need data go in a service", and the feature checklist paths.
  - `AGENTS.md` §6: the new paths. Also fix §2, which says `npm run dev` runs `src/app.js`; `package.json` runs `src/server.js`.
  - `README.md`: the `src/` tree near line 122 still shows the old `controllers/ services/ repositories/` folders. Replace it with the real tree.
  - Do NOT change the history stories in `CLAUDE.md` (`cfcb089`, `src/app.js`). They describe the past.
- Log the work in `docs/tasks/PA3/context/context-<dd>-<mm>.md` for today's date, using the existing file's format. Create it from `docs/tasks/PA-template/context/context-dd-mm.md` if it does not exist.
- Draft an `AI-LOG.md` entry at the top using its template. Fill only `Tool`, `Asked for`, `Kept`; leave `Changed` and `Rejected` empty for me.
- Before writing any log line, open each file it mentions and check that it says what you claim.
- `npm run format`, `npm run check`, then commit: `docs(rules): describe modules and middlewares layout`

## Never

- Never change a test assertion, a contract in `docs/contract/`, `eval.mjs`, `labels.jsonl`, a migration, `.github/workflows/`, or `package.json` dependencies.
- Never read or print `.env`.
- Never add `|| true`, `eslint-disable` (except the one already in the error handler) or `continue-on-error`.
- Never `git push`, open a PR, merge, rebase or squash. I do that.
- Never put a check that needs data (class membership, lab visibility, ownership) into a middleware.

## Stop and ask me when

- A test fails and the only fix you see is changing a test.
- A step would change an HTTP status, a problem slug or a response body (other than the Phase 1 fix).
- `npm run check` is red and you cannot tell why within two attempts.

## Report at the end (in Vietnamese)

- Each commit: hash and message.
- The last lines of `npm run check` (real output, not a summary), and the test count compared with the baseline of 139.
- The ESLint violation you tried in Phase 4 and the error it gave.
- Anything you skipped or could not do, and why.
````
