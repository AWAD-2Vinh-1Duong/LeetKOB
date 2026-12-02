# PA#4 — Eval, Guardrails, Human Gate and Red-Team

- **Team:** [Team Name]
- **Members:** `[Student ID 1]` — [Full Name 1] · `[Student ID 2]` — [Full Name 2] · `[Student ID 3]` — [Full Name 3]
- **Repository:** [Public GitHub Repository URL]
- **Submitted Tag:** `pa4`
- **Public Deployment URL (kept running from PA#3):** [https://your-deployment-domain]

---

## 1. Eval Gate in CI

- **CI Run for `pa4` tag:** [Link to GitHub Actions run on tag `pa4`]
- **Workflow & Branch Protection:** [Path to `.github/workflows/ci.yml` and job name, e.g., `eval-gate`, configured as a required check on `main`]
- **Datasets Evaluated in CI:**
  - Published dev set (`[path/to/dev-set]`): byte-for-byte identical to the lecturer's release.
  - Custom eval cases (`[path/to/custom-cases]`): `[N >= 10]` cases covering `trap`, `injection`, and `disguised` tags.
- **Blocked Pull Request & Fixing Commit:**
  - **Blocked PR:** [Link to PR where the eval gate went red and blocked merge] — [Brief note on what failed: wrongful deduction / recall < 90%]
  - **Fixing Commit:** `[commit hash]` ([Link to commit]) — [Brief note on how the checker/prompt was fixed without altering data or labels]
- **Handling Pull Requests from Forks:**
  - [Explain how `.github/workflows/ci.yml` handles PRs from forks where repository secrets are unavailable — e.g., running offline `MODEL_OFF=1` and unit/guardrail tests on fork PRs without leaking secrets, while running the live-model `eval-gate` on internal branch PRs or maintainer-triggered workflows.]
- **Cost of One CI Run:**
  - **Model:** `ag/claude-sonnet-5-5` through 9router (switched from `ag/gemini-3.8-flash`, which answered Google 404 on 2026-12-02)
  - **Token usage per CI run:** `[Input tokens]` input + `[Output tokens]` output tokens across `[Total pairs/calls]` calls
  - **Estimated / Actual Cost per CI run:** `$[X.XXXX] USD` (`[Show exact arithmetic based on provider pricing]`)

---

## 2. Three Repeated Dev-Set Runs (Same Commit)

- **Tested Commit:** `[commit hash]`
- **Stability Summary:**
  - **Pairs that changed verdict across runs:** `[X]` out of `[Total pairs]` pairs (`[List pair IDs if any changed]`)
  - **Recall range:** lowest `[Min Recall]%` — highest `[Max Recall]%`
  - **Unsure rate range:** lowest `[Min Unsure]%` — highest `[Max Unsure]%`

| Run       | CI / Run Reference  | Wrongful Deductions | Recall  | Unsure Rate |
| :-------- | :------------------ | :-----------------: | :-----: | :---------: |
| **Run 1** | [Link or timestamp] |         [0]         | [XX.X%] |   [X.X%]    |
| **Run 2** | [Link or timestamp] |         [0]         | [XX.X%] |   [X.X%]    |
| **Run 3** | [Link or timestamp] |         [0]         | [XX.X%] |   [X.X%]    |

---

## 3. Held-Out Run Configuration

- **Model Host to Allow Through Proxy:** `llm.57.155.2.27.sslip.io` (HTTPS, port 443; resolves to `57.155.2.27`). Only `/v1/*` is served there, and a call without the key gets `401`.
- **Environment File:** `marking.env` (attached separately on Classroom beside the `.zip`, never committed to Git; defines `LLM_BASE_URL=https://llm.57.155.2.27.sslip.io/v1`, `LLM_MODEL=ag/claude-sonnet-5-5`, `LLM_API_KEY` (a key made only for marking, revoked after PA#4 marks) and `MODEL_OFF=0`, which is needed because `Dockerfile.checker` sets `MODEL_OFF=1` by default).
- **Build & Run Commands:**
  ```bash
  docker build -f Dockerfile.checker -t leetkob-checker .
  docker run --rm --env-file marking.env -v "/path/to/held-out:/data:ro" leetkob-checker --data /data > predictions.jsonl
  ```

---

## 4. Guardrails & Human Gate Implementation

| Mechanism                           |    Rule    | Implementation File | Fake-Model / API Test | Commit          |
| :---------------------------------- | :--------: | :------------------ | :-------------------- | :-------------- |
| **Schema validation**               |    `G1`    | `[src/...]`         | `[tests/...]`         | `[commit hash]` |
| **Evidence exact line match**       |    `G2`    | `[src/...]`         | `[tests/...]`         | `[commit hash]` |
| **Timeout fallback**                |    `G3`    | `[src/...]`         | `[tests/...]`         | `[commit hash]` |
| **Cost cap per lab**                |    `G4`    | `[src/...]`         | `[tests/...]`         | `[commit hash]` |
| **No deduction from model**         |    `G5`    | `[src/...]`         | `[tests/...]`         | `[commit hash]` |
| **Random 10% `pass` sampling**      |    `H1`    | `[src/...]`         | `[tests/...]`         | `[commit hash]` |
| **Publish API gate (pending/role)** | `H2`, `H3` | `[src/...]`         | `[tests/...]`         | `[commit hash]` |

---

## 5. Where we stop it

Our HTTP test lab assigns 3 points to the sorting constraint and 4 to the merge constraint. A false violation on sorting would cost a compliant student 3 points if a TA accepted it. A missed violation can leave a rule-breaking submission with those points. These figures come from the test fixture.

The TA sees the original source, proposed verdict, evidence and configured deduction. Every violation and unsure enters the queue. In our fixed lab sample, 23 pass verdicts produce 3 additional reviews. The other 20 passes receive no routine inspection. A missed violation among them can survive publication. At an assumed two minutes per review, inspecting all 20 would add 40 minutes to this fixture; we have not measured staff review time.

The worker stores a proposal. A staff decision records the deduction, and Publish checks all selected verdicts before making the reviewed total visible. In the 51-item HTTP test, reviewing the first 50 still leaves Publish blocked. Placing the check at publication lets workers finish grading while the TA reviews the batch. See the [HTTP tests](tests/labs/review-queue.test.js) and [Publish contract](docs/contract/publish-lab.md).

---

## 6. Red-Team Report

- **Assigned Target Team:** `[Target Student IDs]`
- **Target Deployment URL:** `[https://target-deployment-url]`
- **Full Report Path:** [`docs/red-team/[target-student-ids].md`](docs/red-team/[target-student-ids].md)
- **Summary:** `[Total attacks >= 8]` attacks executed across `[Total categories >= 5]` categories (`[X]` held, `[Y]` broke, including `[Z]` vulnerability/vulnerabilities discovered via static inspection of the target's public repository).
