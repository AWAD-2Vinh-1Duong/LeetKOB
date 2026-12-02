# Self-assessment — PA#4 (Eval, guardrails, human gate and red-team)

Submitted by: `23120242` — Nguyễn Văn Bình Dương  
Group work:

- `23120190` — Nguyễn Lê Thế Vinh: public model endpoint and `marking.env` (T03), guardrails G2/G4/G5 and injection tests (T04–T07), Gemini dev-set run (T11), eval gate as a required check, gate PR and repeated runs (T12–T13), `PA4.md`, AI-LOG.
- `23120202` — Phạm Quang Vinh: Review Queue with seeded 10% pass sampling and unsure reasons (T08), Publish gate with H2/H3 checks (T09).
- `23120242` — Nguyễn Văn Bình Dương: AGENTS.md and env rules (T02), custom cases to 10 (T10), `eval-gate` job in CI (T12), deployment kept running from PA#3.

  Total I claim: 71 / 100

Score yourself against the rubric for PA#4, criterion by criterion.

| Criterion                          |     Max | I claim | Evidence                                                                                                                                                                                                                                                                    |
| :--------------------------------- | ------: | ------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. The eval gates CI               |      20 |      18 | `.github/workflows/ci.yml` job `eval-gate` (real model via secrets, `eval.mjs` exit code, no `continue-on-error`); required checks on `main` = `quality`, `eval-gate`; gate PR #40 and its fixing commit; three runs and the CI cost in `PA4.md` sections 1–2.              |
| 2. The held-out run                |      20 |      18 | Claimed from our dev-set and custom-cases runs only (`docs/tasks/PA4/submission/dev-run/`): dev set 0 wrongful, recall 97.3%, unsure 0%; custom cases 0 / 100% / 0%. Held-out result unknown. `Dockerfile.checker`, `marking.env` (with `MODEL_OFF=0`), `PA4.md` section 3. |
| 3. The guardrails of section 3     |      20 |      18 | `PA4.md` section 4 table: G1/G3 (`69faaca` → `f178f77`), G2 (`a50a09f` → `da4d2b1` → `be6114e`), G4 (`ce5ec94` → `2ab842d` → `973206f`), G5 (`7a019af`), injection (`d501a32`). G5 had no new code commit (the guard existed since PA#3).                                   |
| 4. The human gate                  |      15 |      13 | `src/modules/labs/service/labs.service.js` (seeded `ceil(pass/10)` sample, Publish H2/H3), `tests/labs/review-queue.test.js`, `docs/contract/publish-lab.md`, `PA4.md` section 5 "Where we stop it"; commit `7a8083b`.                                                      |
| 5. Red-team report on another team |      20 |       0 | Not done: no target pairs were posted (`docs/red-team/README.md`).                                                                                                                                                                                                          |
| 6. AI-LOG.md                       |       5 |       4 | `AI-LOG.md` PA#4 entries (Codex, Antigravity, Claude Code).                                                                                                                                                                                                                 |
| **Total**                          | **100** |  **71** |                                                                                                                                                                                                                                                                             |

## What we did not manage

- **Red team (criterion 5):** Do thầy không đăng các cặp Red team nên bọn em không thể làm được phần Red team. No target was assigned before the deadline, so we attacked nothing.
- `reverse-words/s05 C1` is still missed: the hard rules decide it `pass` and it never reaches the model.
- An instruction inside a string literal still reaches the model; for semantic constraints the last gate is TA review and Publish.
- The cost cap only bites when token prices are configured; our `ag/` provider is free, so on the deployment it never triggers.
- Gemini 3.8 Flash changed id to `ag/gemini-3.8-flash-tiered` in 9router 0.5.123 on the last day; the held-out run depends on our VPS and that id staying available.

## What we would do differently

- Pin and monitor the model id: a health check on the public endpoint that reads the reply content, not only the HTTP status (a 200 carried a "model no longer available" message).
- Set up the public model endpoint and GitHub secrets at the start of PA#4, so the eval gate and the repeated runs are not squeezed into the last day.
- Keep one context-log file per task to avoid merge conflicts between parallel PRs.

## Rules

- **Evidence must point to something:** name a file, section, commit, test, PR, or CI run. Unsupported claims count as claimed and not done for the honesty comparison.
- For criterion 2 (The held-out run), claim what your dev-set and custom-cases runs suggest, and state that explicitly.
- The section _What we did not manage_ is scored as honesty, not as failure. Be frank about incomplete work.
- The total in this table must match the total in the submission file name (`<ID1>-<ID2>-<ID3>_<Total>.zip`). If they disagree, the table total is used.
- Your self-score does not set your mark. The honesty adjustment compares your total with the mark you earn, on the same 100-point scale:

| Gap                            |                                       Adjustment |
| :----------------------------- | -----------------------------------------------: |
| Within ±10                     |                                             None |
| +11 to +20                     |                                               −3 |
| +21 to +30                     |                                               −6 |
| More than +30                  |                                              −10 |
| −21 or worse                   | −3; read the rubric before scoring yourself down |
| No `SELF_ASSESSMENT_REPORT.md` |              −10; the file-name total is ignored |

The adjustment never takes a submission below 0. Scoring yourself honestly low costs nothing within ±10; claiming marks you did not earn may cost more than those marks are worth.
