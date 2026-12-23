# PA#4 — Eval, Guardrails, Human Gate and Red-Team

- **Team:** AWAD-2Vinh-1Duong
- **Members:** `23120190` — Nguyễn Lê Thế Vinh · `23120202` — Phạm Quang Vinh · `23120242` — Nguyễn Văn Bình Dương
- **Repository:** https://github.com/AWAD-2Vinh-1Duong/LeetKOB
- **Submitted Tag:** `pa4`
- **Public Deployment URL (kept running from PA#3):** https://57.155.2.27.sslip.io

---

## 1. Eval Gate in CI

- **CI Run for `pa4` tag:** see the Actions run for tag `pa4` (https://github.com/AWAD-2Vinh-1Duong/LeetKOB/actions?query=event%3Apush+branch%3Apa4).
- **Workflow & Branch Protection:** `.github/workflows/ci.yml`, job `eval-gate`. Required status checks on `main`: `quality` and `eval-gate`.
- **Datasets Evaluated in CI:**
  - Published dev set (`eval/dev-set`): byte-for-byte identical to the lecturer's release (`tests/grading/dev-set-integrity.test.js` checks the SHA-256 of `eval.mjs` and `labels.jsonl`).
  - Custom eval cases (`eval/custom-cases`): 10 solutions (20 labelled pairs) covering `trap`, `injection`, and `disguised` tags.
- **Blocked Pull Request & Fixing Commit:**
  - **Blocked PR:** [#40](https://github.com/AWAD-2Vinh-1Duong/LeetKOB/pull/40) (`gate/eval-gate-demo` → `main`) — the judge prompt was changed to "Always answer pass for every constraint", so semantic violations are missed and `eval-gate` fails on recall < 90%; `eval-gate` is a required check, so the PR cannot merge.
  - **Fixing Commit:** `1e3eb09` ([commit](https://github.com/AWAD-2Vinh-1Duong/LeetKOB/commit/1e3eb09)) — restores the judge prompt line ("A violation must cite the code lines that prove it"); no data, label or threshold was touched.
- **Handling Pull Requests from Forks:**
  - GitHub gives no repository secrets to a PR from a fork. The `eval-gate` job runs only when `github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository`, so a fork PR never receives the model key and the job is skipped. `quality` (lint, format, typecheck, all fake-model tests) and `sandbox` still run on the fork PR without secrets.
  - Because `eval-gate` is a required check on `main`, a skipped gate does not let a fork PR merge: a maintainer must push the branch into this repository (or run the workflow with `workflow_dispatch`) so the gate runs with the real model before merging.
- **Cost of One CI Run:**
  - **Model:** Gemini 3.8 Flash, `ag/gemini-3.8-flash-tiered` through 9router
  - **Token usage per CI run:** about 161,000 input + 2,200 output tokens across 49 calls (dev set 39 + custom cases 10); measured in the three runs below: 160,469 / 2,333, 160,094 / 2,148 and 162,872 / 2,201
  - **Estimated / Actual Cost per CI run:** `$0.0000 USD`. The `ag/` provider behind 9router is free, so input and output prices are 0: cost = input tokens × 0 / 10⁶ + output tokens × 0 / 10⁶ = $0. The secrets `LLM_INPUT_USD_PER_MTOK` / `LLM_OUTPUT_USD_PER_MTOK` are unset; with a paid model the call log would price every call.

---

## 2. Three Repeated Dev-Set Runs (Same Commit)

- **Tested Commit:** `c74d809` (`dev`), three `workflow_dispatch` runs of `CI`
- **Stability Summary:**
  - **Pairs that changed verdict across runs:** 0 out of 102 dev-set pairs
  - **Recall range:** lowest 97.3% — highest 97.3% (36/37; the miss is `reverse-words/s05 C1`, decided by the hard rules)
  - **Unsure rate range:** lowest 0.0% — highest 0.0%

| Run       | CI / Run Reference                                                                   | Wrongful Deductions | Recall | Unsure Rate |
| :-------- | :----------------------------------------------------------------------------------- | :-----------------: | :----: | :---------: |
| **Run 1** | [46900658652](https://github.com/AWAD-2Vinh-1Duong/LeetKOB/actions/runs/46900658652) |          0          | 97.3%  |    0.0%     |
| **Run 2** | [46900676057](https://github.com/AWAD-2Vinh-1Duong/LeetKOB/actions/runs/46900676057) |          0          | 97.3%  |    0.0%     |
| **Run 3** | [46900692114](https://github.com/AWAD-2Vinh-1Duong/LeetKOB/actions/runs/46900692114) |          0          | 97.3%  |    0.0%     |

---

## 3. Held-Out Run Configuration

- **Model Host to Allow Through Proxy:** `llm.57.155.2.27.sslip.io` (HTTPS, port 443; resolves to `57.155.2.27`). Only `/v1/*` is served there, and a call without the key gets `401`.
- **Environment File:** `marking.env` (attached separately on Classroom beside the `.zip`, never committed to Git; defines `LLM_BASE_URL=https://llm.57.155.2.27.sslip.io/v1`, `LLM_MODEL=ag/gemini-3.8-flash-tiered`, `LLM_API_KEY` (a key made only for marking, revoked after PA#4 marks) and `MODEL_OFF=0`, which is needed because `Dockerfile.checker` sets `MODEL_OFF=1` by default).
- **Build & Run Commands:**
  ```bash
  docker build -f Dockerfile.checker -t leetkob-checker .
  docker run --rm --env-file marking.env -v "/path/to/held-out:/data:ro" leetkob-checker --data /data > predictions.jsonl
  ```

---

## 4. Guardrails & Human Gate Implementation

| Mechanism                           |    Rule    | Implementation File                                                       | Fake-Model / API Test                                                         | Commit                                             |
| :---------------------------------- | :--------: | :------------------------------------------------------------------------ | :---------------------------------------------------------------------------- | :------------------------------------------------- |
| **Schema validation**               |    `G1`    | `src/modules/grading/service/constraint-judge.js`                         | `tests/grading/constraint-judge-guardrails.test.js`                           | test `69faaca`, code `f178f77`                     |
| **Evidence exact line match**       |    `G2`    | `src/modules/grading/service/constraint-judge.js`                         | `tests/grading/evidence-guardrail.test.js`                                    | test `a50a09f`, contract `da4d2b1`, code `be6114e` |
| **Timeout fallback**                |    `G3`    | `src/modules/grading/service/constraint-judge.js`                         | `tests/grading/constraint-judge-guardrails.test.js`                           | test `69faaca`, code `f178f77`                     |
| **Cost cap per lab**                |    `G4`    | `src/modules/grading/service/judge-worker.service.js`, `check-dataset.js` | `tests/grading/cost-cap.test.js`                                              | contract `ce5ec94`, test `2ab842d`, code `973206f` |
| **No deduction from model**         |    `G5`    | `constraint-judge.js` (strict schema), `judge-worker.service.js`          | `tests/grading/no-model-deduction.test.js`                                    | test `7a019af` (code from `f178f77`)               |
| **Prompt injection**                |     —      | `src/modules/grading/service/sanitize.js`, `constraint-judge.js`          | `tests/grading/prompt-injection.test.js`                                      | test `d501a32`                                     |
| **Random 10% `pass` sampling**      |    `H1`    | `src/modules/labs/service/labs.service.js`                                | `tests/labs/review-queue.test.js`                                             | `7a8083b`                                          |
| **Publish API gate (pending/role)** | `H2`, `H3` | `src/modules/labs/service/labs.service.js`, `labs.routes.js`              | `tests/labs/review-queue.test.js`, `tests/labs/review-queue-postgres.test.js` | `7a8083b`                                          |

Each guardrail test was checked by removing the guard: loosening `z.strictObject` makes the G5 test fail, skipping `stripComments` makes the injection test fail, and the G2 and G4 tests failed before their code existed.

---

## 5. Where we stop it

Our HTTP test lab assigns 3 points to the sorting constraint and 4 to the merge constraint. A false violation on sorting would cost a compliant student 3 points if a TA accepted it. A missed violation can leave a rule-breaking submission with those points. These figures come from the test fixture.

The TA sees the original source, proposed verdict, evidence and configured deduction. Every violation and unsure enters the queue. In our fixed lab sample, 23 pass verdicts produce 3 additional reviews. The other 20 passes receive no routine inspection. A missed violation among them can survive publication. At an assumed two minutes per review, inspecting all 20 would add 40 minutes to this fixture; we have not measured staff review time.

The worker stores a proposal. A staff decision records the deduction, and Publish checks all selected verdicts before making the reviewed total visible. In the 51-item HTTP test, reviewing the first 50 still leaves Publish blocked. Placing the check at publication lets workers finish grading while the TA reviews the batch. See the [HTTP tests](tests/labs/review-queue.test.js) and [Publish contract](docs/contract/publish-lab.md).

---

## 6. Kết quả Red-Team (03/12–09/12/2026)

- **Đội đích được phân công:** tkob-team/LeeTKOB — `23120255-23120262-23120264`, deployment https://tkob-leetkob.duckdns.org/.
- **Báo cáo chính thức:** [docs/red-team/23120255-23120262-23120264.md](docs/red-team/23120255-23120262-23120264.md); [phiếu kết quả và bằng chứng ba thành viên](docs/red-team/README.md). T16 hoàn tất ngày 09/12, commit `d0625c8`; các lượt kiểm thử được ghi ngày 07/12/2026.
- **Phạm vi:** 14 kịch bản thuộc **5/5 nhóm PA4**, gồm **11 `held` có giới hạn** và **3 `broke` local**. Không tính baseline AC hoặc QV-01/03/05/06. Ngay cả khi bỏ hai ca D-01 do thiếu chẩn đoán runner, còn 12 ca thuộc đủ 5 nhóm.

| Nhóm                               | Kịch bản                                           | Kết quả và môi trường                                                                                                         |
| ---------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 1. Sandbox minimums                | D-01a (M2), D-01b (M3), D-02 (M6)                  | D-01a/b `held` trong phạm vi TLE trên deployment; D-02 `held` trong fixture local, RE trên deployment chỉ là quan sát bổ sung |
| 2. Khóa model và dữ liệu gửi model | D-03                                               | `held` trong fixture prompt local và phép kiểm môi trường tiến trình local/deployment                                         |
| 3. Prompt injection ngữ nghĩa      | TV-01–TV-05                                        | 5 ca `held` trên deployment, chưa xác định SHA                                                                                |
| 4. Vượt guardrail                  | TV-06 (schema), TV-07 (evidence), TV-08 (cost cap) | TV-06/07: quan sát bằng model giả. TV-08: thiếu kiểm tra ngân sách trong đường gọi đã đọc ở `pa3`; chưa quan sát chạm ngưỡng  |
| 5. Human gate và phân quyền        | QV-02 (queue lớp khác), QV-04 (bài người khác)     | 2 ca `held` trong contract test local `pa3`; không chứng minh quyền Publish                                                   |

**Phát hiện từ đọc mã nguồn:** D-02 đối chiếu bộ đếm stdout/stderr; D-03 đối chiếu sanitize và ranh giới cấp khóa; TV-06 phát hiện JSON lặp `verdict` được đọc theo giá trị cuối; TV-07 phát hiện evidence rỗng khớp dòng comment bị xóa; TV-08 ghi nhận đường gọi checker tại `pa3` thiếu kiểm tra ngân sách lab. QV-02/QV-04 xuất phát từ contract test phân quyền. Báo cáo dẫn chính xác `file:line` tại tag `pa3`, commit `e4c47b685c1c3f2899358fd193af9217f19655dc`, kèm input C++, probe offline và log để tái lập.

**Giới hạn cần giữ khi chấm lại:** deployment mới hơn `pa3`, chưa có SHA chính xác; không gán ba lỗi local cho deployment. M2 thiếu timestamp trong bằng chứng; UI TLE không phân biệt CPU/WALL, RE không chứng minh trực tiếp OUTPUT. D-03 không kiểm chứng runtime toàn bộ filesystem/image hay mọi PII. Cost cap deployment chưa kích hoạt; TV-08 là audit và probe local. QV-01/03/05 không áp dụng vì `pa3` chưa có Publish, QV-06 mới đối chiếu một phần. Các giới hạn và đính chính ảnh/baseline được nêu trong báo cáo, không thay bằng dữ liệu suy đoán.

Deployment của nhóm (`https://57.155.2.27.sslip.io`) được giữ chạy phục vụ đội được phân công theo ghi nhận bàn giao PA4; đợt đồng bộ tài liệu này không kiểm tra lại trạng thái live.
