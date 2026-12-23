# T17/T18 release review — 23/12/2026

The submission snapshot is scored **86/100**. It is ready for artifact review, but
T17/T18 are not asserted complete. The original Google Drive folder link in PA5.md
is preserved at the user's request; video content/duration/order was not verified.

## Verified

- Public repository, live HTTPS `/api/version`, current deployed commit `1707f5d7475703d52bb15f5441fbbbd282801c88`.
- All six synthetic marking accounts log in (admin, two TAs, two students, observer).
- Observer overview returns 200; student submission attempt returns 403 before any submission is created.
- ACCESS.md is ignored and excluded from Git. Credentials appear only in the submission-only ACCESS file (plus pre-existing synthetic seed definitions); none in this status/evidence report.
- SELF_ASSESSMENT_REPORT.md is at repository root and has the same total as the zip filename.

Machine-readable nonsecret checks: [release-verification-2026-12-23.json](./assets/release-verification-2026-12-23.json).

## Still required for final release

1. Review and commit the pending documentation/evidence, then submit a PR to merge the final PA5 implementation/documentation into main. Current main/dev diverge; do not force-push main or bypass quality/eval-gate/last-push-review protections.
2. Resolve/review that release PR and wait for checks. After merge, identify the actual main release SHA and create/push Git tag pa5 exactly once. No remote pa5 tag existed at this check.
3. The human operator deploys the tagged commit using PA5.md. Confirm public `/api/version` commit and the rendered footer match the tag. Current frontend bundle check did not confirm the deployed SHA; no visual-footer success is claimed.
4. Verify the supplied video folder is publicly accessible and contains one continuous video at most ten minutes, showing six steps on the tagged public deployment after tagging. Keep the provided URL unchanged unless the user requests otherwise.
5. Update PA5.md's final tag SHA, self-assessment and status/checklist from actual evidence; rebuild the zip after those changes. Do not move a published tag just to replace a documentation placeholder.
6. Submit the reviewed zip to Classroom. The assistant has not submitted it and cannot verify future server availability through the marking window.

No production deployment, tag publication, main merge, Classroom submission, commit or push was executed in this preparation pass. AI-LOG.md was not modified.
