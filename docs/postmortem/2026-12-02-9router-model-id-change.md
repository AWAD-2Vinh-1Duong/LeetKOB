# Incident post-mortem — 9router 0.5.123 changed the Gemini model id (2026-12-02)

- **Status:** Resolved
- **Owner:** Nguyễn Lê Thế Vinh (`23120190`)
- **Environment:** local checker runs and the VPS deployment (`https://57.155.2.27.sslip.io` at the time, replaced by `https://172.198.70.170.sslip.io` for PA#5)
- **All times are `+07:00` (Asia/Ho_Chi_Minh).**

## 1. Summary

On 2026-12-02, while fixing a Gemini 404 through 9router, the team upgraded 9router from
0.5.104 to 0.5.123 (commit `6202a88`, 20:45). The new version addressed the Gemini
Antigravity endpoint correctly, but the Antigravity account exposed Gemini 3.8 Flash under
a new id, `ag/gemini-3.8-flash-tiered`; the old id `ag/gemini-3.8-flash` still appeared in
the model list yet upstream Google rejected it with `404 Requested entity was not found`.
The configured model id was not updated in the same change. Every semantic constraint call
failed until the human checked the 9router dashboard, found the renamed id and updated the
configuration (commit `e093984`, 21:09).

## 2. Impact

- **Who and how many:** any model call configured with `LLM_MODEL=ag/gemini-3.8-flash`
  during the 23-minute window 20:46–21:09 (+07:00): the VPS worker, local checker runs and
  the new real-model `eval-gate` job if it had run with that id. No student submission was
  in a graded cohort at this point (PA#4 prototype stage), and no exact call count was
  recorded because structured request/model logs did not exist yet (they arrive in PA#5
  with this post-mortem's follow-up).
- **Duration:** about 23 minutes (from the 9router upgrade at 20:45:39 to the model-id fix
  at 21:09:09).
- **Wrong marks:** none. A model error or malformed reply is turned into `unsure` by the
  `ConstraintJudge` guardrail, worker verdicts always carry `deduction: 0` until a TA
  reviews them, and hard-rule constraints are decided without the model. The failure
  therefore produced `unsure` proposals and blocked model-dependent checks, not wrongful
  deductions. The real risk was silent degradation: the worker looked alive while the
  semantic layer was not producing model verdicts.

## 3. Timeline

| Time (+07:00)           | Event                                                                                                                                                                                                                                                                            | Evidence                                                                                                                          |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-02 17:50        | Real-model `eval-gate` job added to CI (runs `checker.js` on dev-set and custom-cases).                                                                                                                                                                                          | commit `40a0290`; `.github/workflows/ci.yml`                                                                                      |
| 2026-12-02 20:23        | Public `llm.<domain>` `/v1/*` endpoint for 9router added, so the checker and CI can call the model.                                                                                                                                                                              | commit `21067a3`; PR #34 (`1a1e6c7`, 20:27)                                                                                       |
| 2026-12-02 ~20:40       | Public endpoint returned `503` with Google `404 Requested entity was not found` for every `ag/gemini-*` model, while `ag/claude-sonnet-4-6` returned `200`. 9router 0.5.104 sent Antigravity IDE version `2.22.0`; issue 9router #3725 reports the same 404 on old IDE versions. | `docs/tasks/PA4/context/context-02-12.md` §7                                                                                      |
| 2026-12-02 20:45:39     | 9router upgraded from `0.5.104` to `0.5.123` (`2.33.0` IDE version).                                                                                                                                                                                                             | commit `6202a88`; merged in PR #37 (`db8e980`, 20:46:23)                                                                          |
| 2026-12-02 ~20:46–20:52 | Calls still failed because the account's Gemini 3.8 Flash id is `ag/gemini-3.8-flash-tiered` from this version. The assistant concluded Gemini was unavailable and switched the docs/config to `ag/claude-sonnet-5-5`.                                                           | branch `feat/pa4-model-claude`, commit `9c6920e` (20:52:17); PR #38 opened then closed; `AI-LOG.md` entry 2026-12-02 (`Rejected`) |
| 2026-12-02 ~21:05       | Human opened the 9router dashboard and saw the renamed model `ag/gemini-3.8-flash-tiered`; the team went back to Gemini.                                                                                                                                                         | `AI-LOG.md` entry 2026-12-02 (`Changed`); `docs/tasks/PA4/context/context-02-12.md` §8                                            |
| 2026-12-02 21:09:09     | Model id updated in `.env.example`, `AGENTS.md`, `README.md`, `PA4.md`; real dev-set and custom-cases runs committed with the tiered id.                                                                                                                                         | commits `e093984` and `336db2a`; merged in PR #39 (`c74d809`, 21:11:34)                                                           |
| 2026-12-02 21:31        | PA4 documentation records the eval-gate runs and gate PR; `eval.mjs` results on the fixed model: dev-set 0 wrongful, recall 97.3%, unsure 0%; custom-cases 0 wrongful, recall 100%, unsure 0%.                                                                                   | commit `17c2963`; `docs/tasks/PA4/submission/dev-run/`                                                                            |
| 2026-12-21              | PR #55 (switch to `ocg/deepseek-v4.1-flash`) runs `quality`, `sandbox` and `eval-gate` green on `dev`.                                                                                                                                                                           | PR #55; run `50514297223`                                                                                                         |

## 4. Detection

- **How it was found:** real calls to the public endpoint failed while diagnosing the
  original Gemini 404; the team measured how long the failure went undetected by asking the
  human to inspect the 9router dashboard, which showed the new model id. The assistant had
  taken "Gemini returns 404" as "Gemini is unavailable" and switched models instead of
  checking the dashboard's model inventory. Time from the 9router upgrade to the human's
  discovery: roughly 20 minutes.
- **Why the existing checks missed it:** the deployment container stayed healthy and the
  worker stayed up; 9router could even answer with a success status while carrying a
  provider error message, so a health check that only looks at HTTP status or process
  liveness does not notice a wrong model id. Model failures were converted to `unsure` and
  stored without an operator-visible signal; there was no per-call error metric or alert.
- **Would today's PA#5 alert catch it?** Partly, and the follow-ups close the gap:
  - `GET /observability/overview` now reports model calls, errors and timeouts and the
    trace view shows each `model.call` span with its `outcome` (`ok`, `schema`, `timeout`,
    `model-error`), model id, tokens and cost.
  - `eval-gate` is a required check on PRs; with a real model, a wrong model id makes
    model-dependent verdicts `unsure`, so the checker eval threshold (`unsure <= 20%`,
    recall >= 90%) fails the PR before merge if the configuration is exercised there.
  - The current alert rule `judge-slo-breach` watches judge p95 time and oldest queued job
    age. A model outage that stalls the queue will trip it, but model errors themselves
    are not yet an alert condition; a dedicated model error/timeout alert remains a
    follow-up below.

## 5. Root cause

Two mechanisms combined:

1. **Provider-side rename in the router version.** To fix Google's 404 caused by the old
   Antigravity IDE version in 9router 0.5.104, the team upgraded to 0.5.123 (`6202a88`).
   In 0.5.123 the account's Gemini 3.8 Flash model is routed as
   `ag/gemini-3.8-flash-tiered`; the old id `ag/gemini-3.8-flash` remained visible in the
   model list but Google answered `404 Requested entity was not found` for it
   (`context-02-12.md` §7–8, the `AGENTS.md` diff in `e093984`).
2. **Configuration was not verified against a real model completion.** The app, `.env`
   and `marking.env` still sent the old id, and nothing probed a completion or validated
   the model reply during deploy/documentation edits. Because 9router could return an error
   payload in a 200-shaped response and the guardrail turns any schema failure into
   `unsure`, the failure was quiet rather than loud. The assistant's model switch to
   `ag/claude-sonnet-5-5` (`9c6920e`) was an incorrect leap from the 404 symptom; the human
   corrected it by reading the dashboard inventory.

## 6. Fix

- **Commit `e093984`** ("docs(rules): use the ag/gemini-3.8-flash-tiered model id") updates
  `.env.example`, `AGENTS.md`, `README.md` and `PA4.md` to the new id.
- **Commit `336db2a`** commits the real-model runs with the fixed id under
  `docs/tasks/PA4/submission/dev-run/`: dev set 102 pairs, 0 wrongful, recall 97.3%
  (36/37), unsure 0%, 39 calls; custom cases 20 pairs, 0 wrongful, recall 100%, unsure 0%,
  10 calls.
- **PR #38** (`feat/pa4-model-claude`, commit `9c6920e`) was closed without merging; the
  team kept Gemini through PR #39 (`c74d809`).
- **Verification:** the committed `eval.mjs` summaries pass, and the later CI run on PR #55
  (`50514297223`) shows `quality`, `sandbox` and `eval-gate` all green. The project later
  switched to `ocg/deepseek-v4.1-flash` on 2026-12-19 because the Google account behind
  `ag/` started returning 403; that is a separate event.

_Note on evidence:_ the request logs from 20:45–21:09 were not persisted, so the exact
number of failed calls is unknown; the timeline relies on git history, the PA#4 context log
and the AI-LOG entry written the same day.

## 7. Follow-up

| Action                                                                                                                                                  | Owner            | Status                           | Evidence / link                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Update the model id in env examples, AGENTS, README and PA4 docs                                                                                        | Thế Vinh         | Done                             | commit `e093984`                                                                                                                                                              |
| Commit real dev-set and custom-case runs with the fixed id                                                                                              | Thế Vinh         | Done                             | commit `336db2a`; `docs/tasks/PA4/submission/dev-run/`                                                                                                                        |
| Make real-model `eval-gate` a required check so a broken model/config blocks PRs                                                                        | Team             | Done                             | commit `40a0290`; branch protection JSON in `docs/tasks/PA5/submission/assets/`; green run `50514297223` on PR #55                                                            |
| **Detection:** in-app structured logs, `model.call` spans with outcome/model/tokens/cost, dashboard model errors/timeouts and trace view (PA#5 T10–T12) | Thế Vinh         | Done                             | commits `798d22d`, `11674fa`; `docs/contract/observability.md`; `backend/tests/observability/`                                                                                |
| Alert on model failures and validate a real completion after deploy                                                                                     | Thế Vinh         | Implemented, awaiting deployment | [f13964b](https://github.com/AWAD-2Vinh-1Duong/LeetKOB/commit/f13964b82c67e5a826ab0b786166a348319a37d8) · [local alert and live probe results](../tasks/PA-6/model-checks.md) |
| Check `/v1/models` and one real completion after each 9router upgrade                                                                                   | Dương / Thế Vinh | Checklist documented in repo     | [Operator steps](../tasks/PA-6/model-checks.md) · private VPS notes still pending                                                                                             |
