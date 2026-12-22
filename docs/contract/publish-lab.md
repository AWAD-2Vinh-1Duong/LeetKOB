# Publish a lab

Revision 2 (PA5 T20). A lab is published once, as a whole. There is no unpublish and no per-student publish (product owners' FAQ-12). A mark can still change afterwards through an appeal or a correction, both in `appeals.md`.

`POST /labs/{labId}/publish` accepts an authenticated staff request with no body and a valid `Idempotency-Key`. Lab visibility is checked before the staff role.

- On success, the API returns 200 with `labId` and `publishedAt`. Every later request for the same lab, with the same key or another one, changes nothing and returns the original `publishedAt` with `Idempotent-Replayed: true`.
- The gate checks the entire review queue, including items beyond the first page. Every selected item must have a recorded staff decision.
- Publishing and submitting exclude each other: a submission is either stored first, and publishing answers `judging-pending`, or it is refused with 409 `lab-closed`.
- Publishing freezes the decisions: `PUT /labs/{labId}/review-queue/{verdictId}` answers 409 `lab-published` from then on (`review-queue.md` section 2).
- `GET /submissions/{id}` carries the student's `deduction` and `result` only after a successful publication. Existing submission visibility rules apply.

The checks run in this order:

| Status | Problem slug              | Condition                                                                        |
| ------ | ------------------------- | -------------------------------------------------------------------------------- |
| 401    | `unauthenticated`         | No valid bearer token.                                                           |
| 404    | `lab-not-found`           | The lab is missing or the caller cannot see it, including a TA of another class. |
| 403    | `staff-only`              | A student can see the lab but cannot publish it.                                 |
| 400    | `idempotency-key-missing` | No valid idempotency key.                                                        |
| 409    | `lab-still-open`          | The deadline has not passed, so a student may still submit.                      |
| 409    | `judging-pending`         | A submission of the lab is still queued or running.                              |
| 409    | `review-pending`          | At least one selected verdict still has no TA decision.                          |
