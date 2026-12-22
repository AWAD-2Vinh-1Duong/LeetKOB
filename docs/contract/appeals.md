# Published results, appeals and mark corrections

Revision 1. Source of truth for the `result` of a published submission, for appeals and for mark corrections. Errors are RFC 9457 problem details with `type` = `https://leettkob.dev/problems/<slug>`; a slug used in another contract keeps its status there. Product owners' FAQ entries relied on: FAQ-02, FAQ-04, FAQ-08, FAQ-11, FAQ-12, FAQ-13, FAQ-14.

## 1. The published result

Before the lab is published, no endpoint gives a student a mark, a deduction or a constraint result (FAQ-08). After it, `GET /submissions/{id}` (`labs-and-submission-status.md` section 3) carries `result`:

```json
{
  "publishedAt": "2026-12-22T10:00:00.000Z",
  "appealUntil": "2026-12-29T10:00:00.000Z",
  "graded": true,
  "mark": 7,
  "deductions": [
    {
      "verdictId": "string",
      "constraintId": "c1",
      "constraint": "Do not call std::sort.",
      "deduction": 3,
      "evidence": [{ "line": 4, "text": "std::sort(a, a + n);" }],
      "active": true,
      "appeal": null
    }
  ],
  "changes": []
}
```

- `deductions` holds only what a TA confirmed as a violation. An `unsure`, a proposal the TA rejected and the 10% sample never appear, in any form (FAQ-08).
- The first mark is `max(0, 10 - sum of deductions)` for an Accepted submission, each constraint counted once (FAQ-11). A submission that is not Accepted, that the judge could not finish, or that has no recorded test result, starts at 0 (FAQ-04); a TA can correct it (section 6).
- `graded` is `true` for the student's last submission in the lab, the one whose mark counts (FAQ-02).
- `active` is `false` once an appeal on the deduction was accepted.
- `appeal` is `null` or `{ id, status, reason, createdAt, decidedBy, decidedAt, decisionReason }`, with `status` = `pending`, `accepted` or `rejected`. The last three are `null` while it is pending.
- `changes` is the log of every change of the mark after publishing, oldest first: `{ kind, oldMark, newMark, reason, changedBy, changedAt }`, with `kind` = `appeal` or `correction`. `mark` is the `newMark` of the last one.

## 2. POST /submissions/{id}/appeals

The student who made the submission appeals one deduction (FAQ-13). Body: `{ "verdictId": string, "reason": string }`, no other field; `reason` is 1 to 2000 characters after trimming.

- 201: the appeal, as in `deductions[].appeal`, with `status` = `pending`.
- A deduction can be appealed once, whatever the decision was; there is no way to reopen (FAQ-14). The unique index on the verdict enforces it, so a repeated request creates nothing and gets `appeal-exists`. No `Idempotency-Key` is needed.
- The checks run in this order. The state of the lab is checked before the body, so an early appeal gets `lab-not-published` whatever it contains.

| Status | Slug                   | When                                                                                         |
| ------ | ---------------------- | -------------------------------------------------------------------------------------------- |
| 401    | `unauthenticated`      | No valid bearer token.                                                                       |
| 403    | `student-only`         | The caller is not a student.                                                                 |
| 404    | `submission-not-found` | The submission does not exist or is another student's (the same response).                   |
| 409    | `lab-not-published`    | The lab has not been published.                                                              |
| 409    | `appeal-window-closed` | More than 7 days have passed since `publishedAt`.                                            |
| 400    | `validation-error`     | Malformed JSON, a missing, empty or unknown field.                                           |
| 409    | `not-a-deduction`      | `verdictId` is not in this submission's `deductions`. The response does not say what it was. |
| 409    | `appeal-exists`        | The deduction was already appealed.                                                          |

## 3. GET /labs/{labId}/appeals

Staff of the lab. Query: `status` (`pending`, `accepted` or `rejected`; optional) and `cursor`.

- 200: `{ "items": [...], "nextCursor"?: string, "pendingCount": number }`, at most 50, oldest first. `pendingCount` counts every pending appeal of the lab, whatever the filter and the page. An item is the appeal plus `submissionId`, `studentId`, `verdictId`, `constraintId`, `constraint`, `deduction`, `evidence`, `source` and the current `mark`.
- Errors: 401, 404 `lab-not-found`, 403 `staff-only`, 400 `validation-error` (unknown `status`), 400 `invalid-cursor`.

## 4. POST /labs/{labId}/appeals/{appealId}/decision

Staff of the lab decide a pending appeal. Body: `{ "decision": "accepted" | "rejected", "reason": string }`. The reason is required both ways (FAQ-13), 1 to 2000 characters after trimming.

- 200: the item as in section 3, with `decidedBy`, `decidedAt` and `decisionReason`.
- `accepted` removes the deduction. The mark rises by what the deduction was costing: `max(0, 10 - sum)` without it, minus the same formula with it. Without an earlier correction this is the FAQ-11 formula again; with one, the corrected mark is kept and the difference is added, up to 10. The change is logged in the same transaction.
- `rejected` leaves the mark alone. The student reads `decisionReason`.

| Status | Slug               | When                                                                              |
| ------ | ------------------ | --------------------------------------------------------------------------------- |
| 401    | `unauthenticated`  | No valid bearer token.                                                            |
| 404    | `lab-not-found`    | The lab does not exist or the caller cannot see it, including another class's TA. |
| 403    | `staff-only`       | The caller is a student of the class.                                             |
| 400    | `validation-error` | A missing, empty, wrong or unknown field.                                         |
| 404    | `appeal-not-found` | No appeal with this id in this lab.                                               |
| 409    | `appeal-decided`   | Someone already decided it. A decision is final.                                  |

## 5. GET /labs/{labId}/results

Staff of the lab read the published marks. Query: `cursor`.

- 200: `{ "items": [...], "nextCursor"?: string }`, at most 50, ordered by student then submission time. An item is `{ submissionId, studentId, ...result }` (section 1), for graded submissions only.
- Errors: 401, 404 `lab-not-found`, 403 `staff-only`, 409 `lab-not-published`, 400 `invalid-cursor`.

## 6. POST /labs/{labId}/results/{submissionId}/corrections

Staff of the lab correct one published mark (FAQ-12, and FAQ-14 for an appeal rejected by mistake). Needs an `Idempotency-Key`, scoped to the submission. Body: `{ "mark": number, "reason": string }`; `mark` is 0 to 10 with at most two decimals, `reason` 1 to 2000 characters after trimming.

- 200: the item as in section 5. The old mark, the new mark, who, when and why are added to `changes`; nothing is overwritten.
- Sending the same correction again with the same key changes nothing, even if the mark was corrected again in between: 200 with the current item and `Idempotent-Replayed: true`.

| Status | Slug                      | When                                                     |
| ------ | ------------------------- | -------------------------------------------------------- |
| 401    | `unauthenticated`         | No valid bearer token.                                   |
| 404    | `lab-not-found`           | The lab does not exist or the caller cannot see it.      |
| 403    | `staff-only`              | The caller is a student of the class.                    |
| 400    | `idempotency-key-missing` | No valid idempotency key.                                |
| 400    | `validation-error`        | A missing, empty, wrong or unknown field.                |
| 404    | `submission-not-found`    | No submission with this id in this lab.                  |
| 409    | `lab-not-published`       | Decide in the review queue instead.                      |
| 409    | `mark-unchanged`          | The mark already has this value.                         |
| 422    | `idempotency-key-reused`  | The key was used for a different mark, reason or author. |
