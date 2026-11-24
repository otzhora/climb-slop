---
name: verify-delivery
description: Review and verify an integrated implementation against its acceptance criteria, real entry points, and project checks.
---

1. Start from the integrated candidate and its `Implementation` entry. Check that the tests-first evidence covers changed behavior and that any exception has lead approval and a substitute check. Give the code reviewer the named revision, diff, relevant criteria, and prior findings.
2. Record the review verdict and resolutions in `review.md`. After a pass, advance to `reviewed`. Send QA the same revision, environment setup, and criteria. QA returns repeatable steps and observed results. Record `- AC-1 — …` results in the `QA` section of `verify.md`. Advance to `qa-passed` after the QA marker and criterion coverage are complete.
3. If review or QA finds a defect, record the finding and return to `approved` for a code fix. Ask the engineer to reproduce it with a failing test first. Integrate the correction and obtain fresh review and QA for the candidate. If the plan changes materially, return to planning and obtain renewed approval.
4. Under `Final verification` in `verify.md`, reconcile the candidate with the review and QA revisions and record required project checks and results. Mark that section passing and advance to `verified` only after the candidate passes.
