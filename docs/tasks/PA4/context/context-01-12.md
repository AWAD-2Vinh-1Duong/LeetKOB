# PA4 context — 01/12

1. Implement Review Queue sampling and pagination for T08 — Quang Vinh / Codex

   - Started `feat/pa4-human-gate` from the current `dev` checkout, which already contains stored verdicts and TA decisions.
   - Updated the queue contract and reproduced the missing sample and cursor behavior with HTTP tests before changing the service.
   - The queue includes every violation and unsure, plus a lab-seeded sample of `ceil(pass count / 10)`. Added cursor pagination and an RFC 9457 error for a stale or invalid cursor.
   - Historical verdicts do not store a per-verdict unsure reason. Surfacing exact reasons requires capturing them at the worker and persisting them alongside the verdict.
   - Ran `npm run check` on Node 22 against an isolated PostgreSQL 16 database. All 272 executed tests passed. The dedicated Docker sandbox suite was skipped.

2. Draft the T09 Publish contract — Quang Vinh / Codex

   - Documented API authorization, pending-review checks, persisted publication and idempotent replay.
   - The schema change for PostgreSQL publication is pending approval under AGENTS.md Tier 2.

3. Implement the T09 Publish gate and exercise the HTTP contract.

   - Three new HTTP tests failed before implementation. Added staff access, the full-queue check, scoped replay and publication of a frozen TA deduction. Student reads expose the latest published total for that submission.
   - Updated the review and Publish contracts and the human-gate discussion in PA4.md with fixture data. Added a PostgreSQL integration assertion for concurrent replay and reading the result from another app instance.
   - PostgreSQL needs the publication schema before this change can run on that backend. Migration approval and PostgreSQL execution are pending.

4. Complete the approved PostgreSQL migration for T09.

   - Added `migrations/1796100000000_lab-publications.sql` with a unique lab/key pair for replay and an index for reading the latest publication. Marked T09 complete in the task checklist.
   - Applied all migrations to a fresh local PostgreSQL 16 instance. The direct PostgreSQL review and Publish test passed, including concurrent requests with the same key and a student read from a second app instance.
   - Node 22: lint, format, typecheck and all 275 executed tests passed with PostgreSQL enabled. The dedicated Docker sandbox suite was skipped.

5. Complete T08 unsure reasons — Quang Vinh / Codex.

   - Added a failing HTTP regression for the default worker dropping a judge timeout, then carried per-constraint reasons through the worker, both verdict stores, and the queue contract. The PostgreSQL integration test checks a schema reason after a TA decision and a worker replay.
   - Added the approved nullable verdict column. Previously stored verdicts retain their original evidence and omit the reason when none was recorded. Provider exceptions use a generic model-error reason.
   - Ran all migrations and `npm run check` with Node 22 and a fresh PostgreSQL 16 instance. All 276 executed tests passed. The Docker sandbox execution suite was skipped. Marked T08 complete; the cost-cap guardrail itself belongs to T05.
