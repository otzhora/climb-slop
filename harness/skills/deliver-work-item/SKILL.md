---
name: deliver-work-item
description: Lead a typed work item through specification, a bounded plan-review loop and owner approval, tests-first implementation, review, QA, verification, and handoff.
---

In the examples, `h` means `python tools/harness.py`. Start a resumed item with `h status WI-1`. Read its spec, plan, and recent log entries that affect the current decision.

## Capture and plan

1. Record what the owner wants to build and why with `h intent`. Create the linked item with `h new --intent INT-1` and the required slug and title. In `spec.md`, write observable `AC` criteria, scope boundaries, and assumptions. Ask only for choices that change the product promise or material risk. Advance to `specified`.
2. In `plan.md`, describe the integration path and divide it into `TASK` units. Each brief should carry the relevant criterion text, editable paths, dependencies, an expected red test and passing rerun, and what the worker should return. Plan how QA will exercise the actual product. Advance to `planned`.

## Review the plan and get owner approval

Give a plan reviewer the submitted plan, specification, and decision excerpts. Ask them to check criterion coverage, dependency order, ownership conflicts, and feasibility of the tests. Record their actual verdict with `h plan-review WI-1 --by <reviewer> --verdict <pass|changes-requested> --note <findings>`. On changes requested, fix the findings, record consequential decisions, re-advance to `planned`, and return the revised plan with the old findings for re-review.

Stop reviewing after a pass or the third turn. Send the owner one short summary with the plan link, expected outcome, main tradeoffs, recommendation, and each unresolved blocker. Wait for the owner to see the current plan and make an explicit decision. Record their green light with `approve-plan`. At the cap, `--accept-open-findings` records that the owner explicitly accepted the listed risks. Record requested changes with `owner-plan-changes`, revise, and reopen the bounded review.

## Implement, review, and verify

After approval, run `h brief WI-1 TASK-1` for each ready unit and start fresh workers with only that brief and their role. Get the failing test evidence and the passing rerun for each applicable change. If a worker needs an exception, resolve it before production edits and record the substitute check. Integrate the workers' results and add an `Implementation` log entry with red and green evidence or the documented exception.

Commission code review on the integrated candidate, then QA against the same candidate. Record verdicts and `AC` outcomes in `review.md` and `verify.md`. If findings need a code fix, `h rework WI-1 approved --note <finding>` reopens implementation and its following gates. Add the regression test, integrate the fix, and repeat review and QA. Reopen specification or planning and return to the owner when a fix changes the approved plan materially.

After QA passes, reconcile the candidate with the reviewed and QA-tested revision, run required project checks, and advance through final verification. Record the handoff, usage, and actual delivery state. Use the [CLI reference](../../setup/cli.md) for exact syntax and examples.
