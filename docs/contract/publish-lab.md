# Publish lab deductions

PA4 T09. The idempotency key is scoped to the lab. A fresh key publishes a new snapshot after checking the queue again.

`POST /labs/{labId}/publish` accepts an authenticated staff request with no body and a valid `Idempotency-Key`. Lab visibility is checked before the staff role. Use the same scope and key on a retry.

- On success, the API returns 200 with `labId` and `publishedAt`. A retry returns the original publication metadata with `Idempotent-Replayed: true`.
- The gate checks the entire review queue, including items beyond the first page. Every selected item must have a recorded staff decision.
- The publication records the reviewed deductions from the TA's decisions. Later worker verdicts and edits to unpublished decisions cannot alter a published result.
- `GET /submissions/{id}` exposes its latest published numeric `deduction` only after a successful publication. Existing submission visibility rules apply.

| Status | Problem slug              | Condition                                                                        |
| ------ | ------------------------- | -------------------------------------------------------------------------------- |
| 401    | `unauthenticated`         | No valid bearer token.                                                           |
| 404    | `lab-not-found`           | The lab is missing or the caller cannot see it, including a TA of another class. |
| 403    | `staff-only`              | A student can see the lab but cannot publish it.                                 |
| 400    | `idempotency-key-missing` | No valid idempotency key.                                                        |
| 409    | `review-pending`          | At least one selected verdict still has no TA decision.                          |
