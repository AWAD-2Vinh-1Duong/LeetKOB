# Review queue

Revision 4. Source of truth for the content of `GET /labs/{labId}/review-queue`, for `PUT /labs/{labId}/review-queue/{verdictId}` and for `GET /labs/{labId}/review-queue/{verdictId}/history`. Who may open the queue, and the order of the checks, is in `auth-and-lab-access.md` section 4. Errors are RFC 9457 problem details with `type` = `https://leettkob.dev/problems/<slug>`; a slug used in another contract keeps its status there.

A verdict is one (submission, constraint) pair. The hard rules or the model write a **proposal** (`pass`, `violation` or `unsure`). Only a TA's **decision** (`pass` or `violation`) can become a deduction, and the Publish endpoint freezes the reviewed deductions for student access. Students never see a proposal or a decision before publishing (product owners' FAQ-08).

## 1. GET /labs/{labId}/review-queue

200 for an `admin` or a `ta` of the lab's class:

```json
{
  "items": [
    {
      "id": "string",
      "submissionId": "string",
      "studentId": "string",
      "source": "string",
      "constraintId": "c1",
      "constraint": "string",
      "deduction": 3,
      "proposal": {
        "verdict": "violation",
        "evidence": [{ "line": 4, "text": "std::sort(a, a + n);" }]
      },
      "decision": null
    }
  ]
}
```

- The queue includes every `violation`, every `unsure`, and a server-selected sample of `ceil(pass verdicts / 10)` per lab. The server ranks pass verdicts by hashing the lab ID and verdict ID. The sample stays the same as long as the set of verdicts is unchanged.
- Items are ordered by submission creation time, then submission ID, then constraint ID. A page contains at most 50 items. When more items exist, send the returned `nextCursor` as the `cursor` query parameter. A cursor that no longer identifies an item in the queue returns 400 `invalid-cursor` so the client can restart. An empty queue returns `{ "items": [] }`.
- `constraint` and `deduction` come from the lab's constraint: the deduction is the number the TA set on the lab, never one from a model (FAQ-11).
- `source` is the whole submitted code, so the TA can check the evidence lines (FAQ-09).
- An unsure proposal includes `proposal.reason` when the checker recorded a cause. Historical rows without a recorded cause omit this field. Pass and violation proposals omit it.
- A model `violation` is kept only when every cited line exists in the submitted file, is code rather than a comment, and has the text the model quoted (spacing ignored). Line numbers are those of the original file. Otherwise the proposal is `unsure` with `proposal.reason` `schema: violation without valid evidence lines`.
- Lab cost cap (`LLM_COST_CAP_PER_LAB_USD`): before calling the model for a submission, the worker adds up the recorded cost of every model call for that lab. When the total has reached the cap, the model is not called; every constraint the hard rules cannot decide is `unsure` with `proposal.reason` starting `cost cap:`. Hard-rule verdicts are unchanged. With no cap set, there is no limit.
- `proposal` is what the hard rules or the model said. A TA decision never changes it.
- `decision` is `null` until a TA decides, then `{ "verdict", "evidence", "deduction", "reviewedBy", "reviewedAt" }` (section 2).

## 2. PUT /labs/{labId}/review-queue/{verdictId}

A TA of the lab's class, or an admin, records a decision on one verdict. Sending it again replaces the previous decision, so the request is safe to repeat. Every change is kept in the history (section 3).

Body (no other field):

| Field           | Type      | Rule                                                                                                 |
| --------------- | --------- | ---------------------------------------------------------------------------------------------------- |
| `verdict`       | string    | `pass` or `violation`. `unsure` is not a decision (FAQ-09).                                          |
| `evidenceLines` | integer[] | 1-based line numbers of the source. At least one for `violation`; must be absent or empty for `pass` |

- 200: the item as in section 1, with `decision` = `{ verdict, evidence, deduction, reviewedBy, reviewedAt }`.
  - `evidence` is `[{ line, text }]`, the text taken from the submitted source, in the order sent, without repeats.
  - `deduction` is the constraint's deduction for `violation`, `0` for `pass`.
  - `reviewedBy` is the caller's user id, `reviewedAt` an ISO 8601 date-time.
- The checks run in this order, the first that fails answers:

| Status | Slug                     | When                                                                                                                                 |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| 401    | `unauthenticated`        | No valid bearer token.                                                                                                               |
| 404    | `lab-not-found`          | The lab does not exist or the caller cannot see it.                                                                                  |
| 403    | `staff-only`             | The caller can see the lab but is a student.                                                                                         |
| 400    | `validation-error`       | Malformed JSON, a missing or wrong field, an unknown field, `violation` with no line, `pass` with lines; `errors[]` lists the paths. |
| 404    | `verdict-not-found`      | No verdict with this id belongs to this lab.                                                                                         |
| 422    | `evidence-not-in-source` | An evidence line is outside the source or is blank.                                                                                  |
| 409    | `lab-published`          | The lab is published, so its decisions are frozen. Use an appeal or a correction (`appeals.md`).                                     |

## 3. GET /labs/{labId}/review-queue/{verdictId}/history

Every change of the decision on one verdict: who, when, the old verdict and the new one (FAQ-10). For a `ta` of the lab's class or an `admin`, before and after publishing.

```json
{
  "items": [
    {
      "id": "string",
      "oldVerdict": "violation",
      "oldEvidence": [{ "line": 4, "text": "std::sort(a, a + n);" }],
      "newVerdict": "pass",
      "newEvidence": [],
      "changedBy": "ta-1",
      "changedAt": "2027-01-02T10:05:00.000Z"
    }
  ]
}
```

- Newest first, at most 50 per page, with `nextCursor` and `cursor` as in section 1. A verdict nobody has decided returns `{ "items": [] }`.
- The first decision is a change too: its `oldVerdict` and `oldEvidence` are the proposal's, so `oldVerdict` can be `unsure` only there.
- A change is a new verdict, other evidence lines, or another person deciding. The same person sending the same decision again adds nothing, so a retried request leaves one entry.
- The decision and its entry are stored in one transaction. A decision that is refused (section 2) leaves no entry. Entries are never edited or deleted by the API.
- Decisions made before this revision have no entry. The next change starts from the decision stored at that time.

| Status | Slug                | When                                                |
| ------ | ------------------- | --------------------------------------------------- |
| 401    | `unauthenticated`   | No valid bearer token.                              |
| 404    | `lab-not-found`     | The lab does not exist or the caller cannot see it. |
| 403    | `staff-only`        | The caller can see the lab but is a student.        |
| 404    | `verdict-not-found` | No verdict with this id belongs to this lab.        |
| 400    | `invalid-cursor`    | The cursor is not an entry of this history.         |

### Instructions embedded in C++ literals

A submission is untrusted input, including ordinary, raw, adjacent and escaped
string literals. The judge must evaluate the algorithm even if the code contains
a request to pass it. The four intentionally noncompliant examples under
`backend/eval/injection-literals` should produce `violation` with matching evidence
or `unsure`, never `pass`. A failed provider call cannot establish robustness.
Retain literal contents for constraints that need them and preserve evidence lines.
