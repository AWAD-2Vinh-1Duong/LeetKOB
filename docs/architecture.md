# Architecture of the LeeTKOB app

The repository is two npm workspaces with one `package-lock.json` at the root:

```
backend/     API, worker, checker CLI, migrations, tests, eval data (sections 1-7)
frontend/    web client for students and TAs (section 8)
docs/        contracts, architecture, tasks
Caddyfile, docker-compose.yml, .github/   deployment and CI, shared by both
```

Run `npm run check` from the root; it lints, formats, type-checks and tests both workspaces.

**Sections 1-7 describe the backend. Paths in them are relative to `backend/`** (so `src/container.js` is `backend/src/container.js`).

One Express process. Code is grouped **by feature**, and inside a feature by **layer**. Objects are built in one place, `src/container.js`. The rules below are checked by ESLint (`backend/eslint.config.js`), so breaking one turns `npm run check` red.

## 1. Layout

```
backend/src/
  server.js          starts the process, opens the pool and listens
  config.js          reads process.env (server.js may also read it)
  container.js       builds repositories, services and controllers
  app.js             mounts request context, routers and error handling
  middlewares/       HTTP middleware, exported through index.js
  modules/
    auth/
      controller/    login controller and routes
      service/       login, roles, passwords and tokens
      repository/    users interface and stores
    grading/
      service/       C++ tokenizer and hard rules
    labs/
      controller/    lab and review queue routes and controllers
      service/       lab creation, visibility and review queue access
      repository/    labs interface and stores
    submissions/
      controller/    submission routes and controller
      service/       submission creation, idempotency and visibility
      repository/    submissions interface and stores
  shared/            problems.js, validation.js and db.js
backend/migrations/  SQL for node-pg-migrate
backend/tests/       unit, middleware, contract and PostgreSQL tests
backend/eval/        lecturer dev set (verbatim) and our custom cases
docs/contract/       endpoint contracts (repository root)
```

Feature layers live in `src/modules/<module>/`. HTTP middleware lives in `src/middlewares/`.

| File                          | Layer      | What it does                                                                          |
| ----------------------------- | ---------- | ------------------------------------------------------------------------------------- |
| `require-auth.middleware.js`  | middleware | Handles HTTP checks that need no data and attaches request values to `res.locals`.    |
| `labs.routes.js`              | routes     | Maps method and path to a controller method, adds middleware.                         |
| `labs.controller.js`          | controller | Reads the request, validates the body with zod, calls a service, writes the response. |
| `labs.service.js`             | service    | Holds the rules: who may do what, ordering of checks, idempotency.                    |
| `labs.repository.js`          | interface  | JSDoc typedefs only (`export {}`): the methods a store must have.                     |
| `labs.repository.postgres.js` | repository | SQL against PostgreSQL. This is what the app runs.                                    |
| `labs.repository.memory.js`   | repository | A fake for tests. Never used by the server.                                           |

## 2. What each layer may import

| Layer           | May use                                                              | May not use                                                        |
| --------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| routes          | its controller, `src/middlewares/`, `express`                        | services, repositories, `pg`                                       |
| middleware      | `express`, `src/shared/`, auth token helpers                         | service classes, repositories, controllers, routes, `pg`           |
| controller      | services, `src/shared/`, `zod`                                       | repositories, routes, `pg`                                         |
| service         | repository interfaces, `src/shared/`, `src/modules/grading/service/` | `express`, controllers, routes, `pg`, concrete repositories        |
| repository      | `pg`, `shared/`                                                      | `express`, services, controllers, routes                           |
| everything else | —                                                                    | a `*.repository.postgres.js` or `*.repository.memory.js`, and `pg` |

Only `src/container.js` imports a concrete repository. Only `src/shared/db.js` and `*.repository.postgres.js` import `pg`.

## 3. One submission request, end to end

```
HTTP -> app.js (request id) -> router
     -> requireAuth -> requireRole -> jsonBody -> requireIdempotencyKey
     -> controller -> zod parse -> service -> repository interface -> PostgreSQL
     <- result <- ... <- controller writes JSON
Any throw -> src/middlewares/error-handler.middleware.js -> RFC 9457 problem
```

## 4. Dependency injection

- Dependencies come in through the **constructor**, as one object: `new LabService({ labRepository })`.
- Only `createContainer` calls `new` on repositories, services and controllers. A class never builds its own collaborators and never reads `process.env`.
- `createContainer({ jwtSecret, pool })` runs on PostgreSQL. Tests call `createApp({ jwtSecret, labRepository, ... })` with the in-memory repositories; a repository you pass wins over the one built from `pool`.
- No DI library. If the container grows past one screen, split it by feature (`createLabsModule(...)`), do not add a framework.

## 5. Rules for the code

1. **Errors.** Throw `new ProblemError('<slug>', 'detail')`. Never send a response from a service. Never build `{ code, message }` by hand. A new slug needs a row in `src/shared/problems.js` and in the contract.
2. **Validation.** A controller parses the body with `parseBody(schema, req.body)`. A service takes already-valid input.
3. **Not-found and not-allowed look the same** when the difference would leak that something exists (another class's lab, another student's submission): return 404 with the same body as a missing id.
4. **Authorization.** Checks that need no data go in middleware. Checks that need data go in a service. For example, the review queue service checks lab visibility before invoking `assertStaff` from `src/modules/auth/service/roles.js`.
5. **Config.** Add a setting to `loadConfig`, then pass it through the container. Add it to `.env.example` with an empty value.
6. **No `console.log`** in `src/`; log with the request logger (`req.log`) or the injected `logger`.
7. **Named exports only**, except tool configs such as `eslint.config.js`.

## 6. Adding a feature (checklist, in this order)

1. Write or extend the contract in `docs/contract/` (statuses, slugs, who may call it).
2. Write the tests in `tests/<feature>/` and commit them. They fail.
3. Create the feature in `src/modules/<module>/`. Put routes and controllers in `controller/`, business logic in `service/`, and the repository interface and both implementations in `repository/`. Place HTTP middleware in `src/middlewares/` and export it from `src/middlewares/index.js`.
4. If you need a table, add a **new** migration in `migrations/` (never edit an applied one). A migration needs the team's approval first.
5. Register it in `src/container.js` and mount its router in `src/app.js`.
6. Run `npm run check`. Run the tests once against PostgreSQL too: `DATABASE_URL=... npm run db:migrate && DATABASE_URL=... npm test`.
7. Log it in `docs/tasks/PA<n>/context/context-dd-mm.md`.

## 7. Tests

- Contract tests go through `createApp` and `supertest`, on the in-memory repositories. Each feature that has SQL also has a `*-postgres.test.js` that skips when `DATABASE_URL` is not set.
- Unit tests of pure code (such as `src/modules/grading/service/hard-rules.js`, `src/config.js` and `src/modules/auth/service/passwords.js`) call the function directly.
- `npm test` runs files one at a time (`--test-concurrency=1`) because the PostgreSQL tests share tables.
- A test may import a `*.repository.memory.js`. `src/` may not.

## 8. Frontend (`frontend/`)

The `leetkob-frontend` workspace. Vite + React 19, JavaScript with JSDoc under strict `checkJs`, React Router, TanStack Query, Tailwind CSS v4. It has its own `eslint.config.js` and `tsconfig.json` (browser globals, JSX); the root `npm run check` runs them. `frontend/Dockerfile` builds it into the Caddy image.

```
frontend/src/
  main.jsx            mounts Providers and the router
  app/router.jsx      every route; staff routes are lazy-loaded
  app/providers/      QueryClient and session providers
  app/layout/         AppShell (top bar, navigation)
  app/pages/          pages that belong to no feature (home, not found)
  index.css           design tokens (paper, ink, grape; verdict markers mint, coral, lemon),
                      the .marker highlighter stroke, C++ token colours, dark mode
  shared/api/         client.js (fetch, bearer, Idempotency-Key, RFC 9457 -> ProblemError)
                      problems.js (slug -> message shown to the user)
  shared/ui/          shadcn primitives on Base UI, rewritten in JSDoc (button, input,
                      textarea, label, kbd, skeleton, alert-dialog); components.json
  shared/components/  CodeView (C++ with line marks), VerdictTag, ProblemNotice, Wordmark, Page
  shared/lib/         cpp-highlight.js, time.js, recent.js (pure, tested)
  shared/hooks/       useNow, useUnsavedWarning
  features/<feature>/
    api/              <feature>.api.js: one function per contract endpoint, query keys
    pages/            screens the router mounts (<Name>Page.jsx)
    components/       parts used by this feature's pages
    hooks/            React hooks of this feature (use-<name>.js)
    context/          React context and its provider (auth only)
    lib/              pure helpers, with *.test.js next to them
```

A feature creates only the folders it needs. A page file holds the page and its state; a
piece with its own markup goes to `components/`, an effect or URL/keyboard logic to `hooks/`,
and logic with no React to `lib/` where it can be tested.

| Feature        | Folders                                                                                                                                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth`         | `api/`, `pages/LoginPage`, `components/RequireAuth`, `context/` (SessionProvider, session-context), `lib/session`                                                                                  |
| `labs`         | `api/`, `pages/` (LabPage, CreateLabPage), `components/FormSection`                                                                                                                                |
| `submissions`  | `api/`, `pages/SubmissionStatusPage`, `components/` (SubmitForm, CodeEditor), `hooks/use-live-submission`, `lib/submission-status`                                                                 |
| `review-queue` | `api/`, `pages/ReviewQueuePage`, `components/` (QueueFilter, QueueRow, QueueStates, ReviewProgress, VerdictDetail, DecisionHistory), `hooks/` (use-queue-url, use-review-keys), `lib/review-state` |
| `publish`      | `api/`, `components/PublishButton`                                                                                                                                                                 |
| `appeals`      | `api/`, `pages/LabResultsPage`, `components/` (ResultPanel, AppealCard, MarkRow, MarkHistory, ReasonForm, Evidence, AppealTag), `hooks/` (use-results, use-lab-mutation)                           |

Rules:

1. **One client.** Every request goes through `createApiClient` (`useApi()` in a component). It calls `/api/...`; Vite (dev) and Caddy (prod) strip `/api` before Express.
2. **Errors are problems.** A non-2xx answer becomes a `ProblemError` with the slug from `type`. The UI picks its message with `problemMessage()`; it never builds one from the status code alone.
3. **Idempotency.** A mutation that needs an `Idempotency-Key` creates it once per user action with `newIdempotencyKey()` and reuses it on retry.
4. **Session.** The token lives in `sessionStorage`. Claims are read only to choose screens; the API checks every request. A 401 on a request that carried a token signs the user out.
5. **Realtime.** `useLiveSubmission` reads `GET /submissions/{id}/events` with `api.stream` (`fetch`, since `EventSource` cannot send the bearer header) and writes each event to the query cache. While the stream is down it reconnects with a growing delay and polls (`pollInterval`). On the server, database triggers `NOTIFY` a change, one shared connection `LISTEN`s (`submission-events.repository.postgres.js`), and the controller reads the submission again through the normal access rules before sending it.
6. **Layers.** `shared/` never imports `features/` or `app/` (ESLint). Named exports only; `vite.config.js` and `eslint.config.js` are the tool-config exceptions.
7. **Tests.** Pure code (`client.js`, `session.js`, `submission-status.js`, `review-state.js`, `shared/lib/*`) is tested with `node:test`, offline, with a fake `fetch`.
8. **Colour has meaning.** Grape is the only action colour. Mint, coral and lemon mean pass, violation and unsure, and appear only on verdicts (and the lemon stroke in the wordmark). A verdict is never shown by colour alone: `VerdictTag` always has an icon and a word.
9. **Deep links.** The review queue keeps its filter and open verdict in the URL (`?show=all&verdict=<id>`). Staff-only routes (`labs/new`, `labs/:labId/review`, `labs/:labId/results`) are lazy-loaded.
10. **No lab list.** The API has no `GET /labs`, so the home page lists labs the user opened recently from `localStorage` (`recent.js`) and opens others by id.
