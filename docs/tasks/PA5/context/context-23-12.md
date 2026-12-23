# Context PA#5 — 23/12/2026

## T05 — Deployment and rollback documentation

- Updated `PA5.md` section 1 with the provided public URL, `/api/version`, configuration/data paths (no secret values), deployment and compatible code rollback commands.
- Added a copy-pasteable Bash verification block with an EXIT trap that restores the original branch or detached commit, rebuilds, and verifies the original version after a rollback test.
- Documented additive PA5 migrations, backup with `pg_dump` before any schema down, and the current absence of a down script in `backend/package.json`.
- Marked T05 complete in the checklist and added T17 instructions to record `git rev-parse --short pa5` and check the endpoint/footer. Kept final SHA placeholders.
- Added the newest T05 entry to `AI-LOG.md`. No deployment, rollback, migration, commit or push was performed.
- Local validation passed: repository-wide `npm run format:check`, `git diff --check`, and `bash -n` on the rollback/restore verification block. VPS execution remains unverified.
