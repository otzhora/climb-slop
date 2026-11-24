# Harness CLI

Run `python tools/harness.py` with Python 3.11 or later. The script uses its own location to find the repository, even when called by absolute path from another directory. Git is required for initialization, staged and base checks, and the harness tests.

```sh
python tools/harness.py --help
python tools/harness.py plan-review --help
python tools/harness.py usage record --help
```

## Commands

| Command after `python tools/harness.py` | Input and effect |
| --- | --- |
| `init TARGET [--apply]` | Preview a scaffold in the target Git root. `--apply` copies missing files and reports collisions with harness-owned files. |
| `intent SLUG --title TEXT --what TEXT --why TEXT` | Record original product intent as an `INT`. |
| `adr SLUG --title TEXT --decision TEXT --why TEXT` | Create a proposed architecture decision as an `ADR`. |
| `standard SLUG --title TEXT --rule TEXT --scope TEXT` | Create a `STD`. Link it from `docs/standards/README.md` before checking the project. |
| `debt SLUG --title TEXT --impact TEXT --revisit TEXT` | Create a `DEBT` record with the impact and trigger to revisit. |
| `new SLUG --title TEXT --intent INT-ID` | Create the next `WI` under `docs/work-items/` and link it to an existing intent. |
| `index TYPE` | List IDs, titles, and paths in numeric order. Types are `INT`, `ADR`, `STD`, `DEBT`, and `WI`. |
| `status [WI-ID] [--json]` | Show current phase, next step, explicit blocker, and the plan-review count and cap state in JSON. With no ID, list all items. |
| `brief WI-ID TASK-ID` | Print exactly one task section from the active plan for a worker. New items require an approved, unblocked plan. |
| `advance WI-ID PHASE --note TEXT` | Validate the evidence for the next phase and record its acceptance. Plan review and approval use dedicated commands. |
| `plan-review WI-ID --by NAME --verdict pass\|changes-requested --note TEXT` | Record a reviewer's verdict for the submitted plan. The first two unsuccessful reviews return the item to `specified`. A pass or the third unsuccessful review routes the item to the owner. |
| `approve-plan WI-ID --by NAME --note TEXT [--accept-open-findings]` | Record the owner's actual authorization for the submitted plan. Use the flag only when the owner explicitly accepts unresolved findings after the review cap. |
| `owner-plan-changes WI-ID --by NAME --note TEXT` | Record the owner's feedback after a passing review or exhausted review limit. Return to `specified` and open a fresh three-turn review cycle. |
| `rework WI-ID PHASE --note TEXT` | Return to an earlier phase, retaining accepted evidence through that phase and reopening later gates. |
| `block WI-ID --note TEXT` / `unblock WI-ID --note TEXT` | Record a concrete dependency or how it was resolved. |
| `usage record WI-ID --run ID --role ROLE --source SOURCE [--model MODEL] [--input N] [--cached-input N] [--output N] [--phase PHASE]` | Record one attributable AI run. |
| `usage report [WI-ID] [--json]` | Summarize known totals and missing fields by source for one item or the whole project. |
| `check [--staged] [--base REF]` | Validate layout, record IDs, evidence, and lifecycle state. With a base, also check historical records and the append-only log and JSON histories. |
| `test [--full]` | Run the harness tests and the configured `quick` checks. `--full` adds the configured `full` checks. |

Use lowercase hyphenated slugs such as `account-export`. Record numbers are allocated in the current checkout. Commands that operate on an existing item take its ID such as `WI-1`. The CLI generates `state.json` and `usage.json`; write human evidence in Markdown. A failed validation exits with status 1 and a `harness:` message. Argument syntax errors produce usage help and exit with status 2.

## Worked delivery

From a copy of the harness, preview and apply to the target repository. For a checkout that will itself become the project, use `.` as the target.

```sh
python tools/harness.py init /path/to/project
python tools/harness.py init /path/to/project --apply
```

Use the target project's script for the rest of the delivery.

```sh
python tools/harness.py intent account-export --title "Export account data" --what "Download account data" --why "Keep a portable copy"
python tools/harness.py new account-export --title "Deliver account export" --intent INT-1
python tools/harness.py status WI-1
```

### Review and approve the plan

In `spec.md`, describe the scope and add an observable acceptance criterion such as `- AC-1 — The owner can download a CSV export.` Advance to `specified`. Fill `plan.md` with at least one `## TASK-1 — Title` section containing `### Outcome`, `### Scope and context`, and `### Checks and return`. Advance to `planned` and send that plan for review.

```sh
python tools/harness.py advance WI-1 specified --note "Scope and AC-1 recorded"
python tools/harness.py advance WI-1 planned --note "Submit the export plan"
python tools/harness.py plan-review WI-1 --by plan-reviewer --verdict changes-requested --note "TASK-1 needs an empty export check"
```

Add the empty export check to the plan and re-submit. Record the second verdict after the reviewer returns it, then record approval only after the owner sees the reviewed plan and gives the green light.

```sh
python tools/harness.py advance WI-1 planned --note "Plan now covers empty exports"
python tools/harness.py plan-review WI-1 --by plan-reviewer --verdict pass --note "Empty export check and acceptance coverage confirmed"
python tools/harness.py approve-plan WI-1 --by owner --note "Owner approved the revised export plan"
python tools/harness.py brief WI-1 TASK-1
```

If the owner asks for another approach, run `owner-plan-changes WI-1 --by owner --note "…"` before editing the submitted plan. If the third review still has findings and the owner explicitly accepts them, run `approve-plan WI-1 --by owner --accept-open-findings --note "…"` and record which findings they accepted. Include a reference to the owner's decision when available. To revise the acceptance criteria after the owner asks for changes, first record their feedback and then rework to `intent`.

### Deliver and verify

After tests-first implementation, add `## LOG-1 — Implementation` to `log.md`. Fill the template's When, Actor, Action, Rationale, and Evidence fields. Add `- Red — …` with the actual failing command and failure and `- Green — …` with its passing rerun. Where the lead approved an exception, use `- Tests-first exception — …` in place of `Red` and use `Green` for the substitute check.

```sh
python tools/harness.py advance WI-1 implemented --note "Integrated the export and recorded test evidence"
```

When code review passes, fill `review.md` with the reviewer, reviewed revision, and findings or resolutions. Set `- [x] Review passed` on the first content line. In the `QA` section of `verify.md`, record the environment and revision, use `- AC-1 — …` for the observed result, and set `- [x] QA passed` after QA passes.

```sh
python tools/harness.py advance WI-1 reviewed --note "Code review passed on the candidate"
python tools/harness.py advance WI-1 qa-passed --note "QA exercised the export through Settings"
```

If review or QA finds a code defect, use `rework WI-1 approved --note "…"`. Add a regression test first, then fix, integrate, and repeat review and QA. Rework to `specified` for a new plan or `intent` for a new specification. Both require a fresh plan review and owner approval.

After reconciling the reviewed and QA-tested revision, run project checks. Record their outcomes in `Final verification` and set `- [x] Verification passed`. Add a `Handoff` log entry with the actual delivery state and owner next steps.

```sh
python tools/harness.py test --full
python tools/harness.py advance WI-1 verified --note "Confirmed candidate and final checks"
python tools/harness.py advance WI-1 done --note "Handoff recorded"
python tools/harness.py check
```

## Automation and maintenance

- `check` reads the working tree. `check --staged` reads the index and compares against `HEAD` when it exists. `check --base origin/main` compares current records against a named commit or ref. Stage the accepted Markdown and JSON changes together.
- Put argument arrays under `[checks]` in `harness.toml`, for example `quick = [["{python}", "-m", "unittest", "discover", "-s", "tests"]]`. `{python}` uses the interpreter running the harness. Commands run from the repository root and stop at the first failure.
- Use source `measured`, `estimated`, or `unavailable` for usage. Omit unknown counts. Cached input is included in the input count. Repeating a run ID with identical fields is safe. Use `--phase` to attribute late-arriving counts to the original phase.
- If an interrupted process left a `.harness-*.lock` in `docs/work-items/`, confirm its writer has exited before removing that lock and retrying.
- Existing schema 1 items keep their original lifecycle and remain valid. New items use schema 2 with review, approval, tests-first evidence, and separate QA gates. Keep committed history intact. When adopting these gates for a live schema 1 item, create a linked schema 2 follow-up from its intent and carry over the applicable evidence with provenance.
