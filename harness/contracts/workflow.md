# Work-item workflow

The project keeps its records under the fixed layout below. The repository-level instructions and delivery machinery live outside `docs/`.

| Location | Record |
| --- | --- |
| `docs/idea/` | `README.md` indexes `idea.md`, `roadmap.md`, and `intents/` |
| `docs/idea/intents/` | `INT-1-account-export.md` preserves the owner's what and why |
| `docs/arch/` | `ADR-1-store-exports-outside-db.md` records a decision, rationale, and status. Filenames serve as the index. |
| `docs/standards/` | `README.md` indexes standards such as `STD-1-testing.md` |
| `docs/debt/` | `README.md` points to the debt inventory. `DEBT-1-export-cleanup.md` records impact and revisit trigger. |
| `docs/work-items/` | `README.md` points to work-item status. `WI-1-account-export/` holds the delivery. |

Use `intent`, `adr`, `standard`, `debt`, and `new` to allocate record numbers. Reference full IDs in prose and links, e.g. `[ADR-2](../../arch/ADR-2-expire-download-links.md)`. Add standards to the standards index using their `STD` IDs. `index INT`, `index ADR`, `index STD`, `index DEBT`, and `index WI` list records in numeric order. The harness allocates the next ID in the current checkout. The lead creates records in a shared checkout or coordinates numbering across branches. The merge check rejects a duplicate ID in the combined tree.

A work-item folder can change its descriptive slug while retaining its WI ID. Update its links and keep the linked intent and append-only histories intact.

## Lifecycle

| Phase reached | Evidence |
| --- | --- |
| `intent` | `new` links to an existing `INT` record. |
| `specified` | `spec.md` records scope, assumptions, and observable criteria with IDs such as `AC-1`. |
| `planned` | `plan.md` records dependencies and work units such as `TASK-1`. Each task has an outcome, scope and context, and checks and return. |
| `plan-reviewed` | `plan-review` records a passing verdict for the submitted plan, with reviewer and findings. |
| `approved` | `approve-plan` records the owner's explicit green light for that plan. |
| `implemented` | An `Implementation` entry in `log.md` identifies the integrated change and its tests-first evidence. |
| `reviewed` | `review.md` names the reviewer, reviewed revision, findings and resolutions, and a passing verdict. |
| `qa-passed` | The `QA` section in `verify.md` names the revision and environment, records an observed result for every `AC` ID, and records the QA verdict. |
| `verified` | The `Final verification` section in `verify.md` confirms the reviewed and QA-tested candidate and records the final project checks and verdict. |
| `done` | A `Handoff` entry in `log.md` gives the usage instructions, delivery state, and remaining owner action. |

### Plan review and owner decision

The lead submits the plan with `advance WI-1 planned`, then records the plan reviewer's actual verdict through `plan-review`. Changes requested return the first two attempts to `specified` for a revised plan and another review. A pass or the third unsuccessful turn routes the submitted plan to the owner. At the cap, present the open findings and their consequences alongside the plan. The lead records the owner's explicit acceptance with `approve-plan --accept-open-findings` or records their feedback with `owner-plan-changes`. Owner-requested changes start a fresh cycle of at most three reviews. Approval binds the submitted plan evidence. Treat waiting for the owner as a normal gate in `status`.

### Implementation, review, and QA

Start engineers with the approved plan's scoped briefs. Record the expected failing test and observed failure before production edits, then the passing rerun after the fix. Use `Red` and `Green` fields in the `Implementation` log entry. A lead-approved `Tests-first exception` with its reason and a passing substitute `Green` check covers work where the red step is inapplicable or infeasible.

Once integrated, record the passing code-review verdict, then the QA verdict on the reviewed candidate. Use `- [x] Review passed` in `review.md`, `- [x] QA passed` in the `QA` section of `verify.md`, and `- [x] Verification passed` in `Final verification`. Write QA criterion results as `- AC-1 — Observed result` lines. Final verification confirms that review and QA covered the candidate and records the required project checks.

If review or QA exposes a code issue, use `rework WI-1 approved --note "Fix the finding"`, fix with a focused regression test, and repeat the downstream gates. Use `rework WI-1 specified` for changes to the approved plan or `rework WI-1 intent` when the specification needs to change. Both reopen review and owner approval. Rework retains accepted evidence through its target. Refresh the invalidated evidence for the revised candidate.

Use `block WI-1 --note "Reason"` and `unblock WI-1 --note "Resolution"` for concrete dependencies. Keep the accepted history of a completed item and link a follow-up as needed. The [CLI guide](../setup/cli.md) has command syntax and an end-to-end example.

## Traceability

Use `log.md` for significant actions and decisions. Each `LOG` entry includes a UTC time, actor, action, rationale, and evidence. Record the deciding role or person, plus a run ID when available. Link relevant `INT`, `ADR`, `STD`, `DEBT`, `WI`, `TASK`, and `AC` IDs. Append a correction rather than rewriting the committed log. Evidence can point to file changes, a revision, observed checks, or where the owner made a decision.

The CLI owns `state.json` and `usage.json`. Commit the generated records and their Markdown evidence together. `check --staged` validates what Git will commit, and `check --base <commit>` compares prior history in CI. Checks cover layout, identity, evidence format, and recorded history. Reviewers and the lead verify the underlying behavior and claims.

## Usage

Use one stable run ID per attributable run. The lead records measured counts when exposed, estimated counts when a real estimate exists, and unavailable when neither input nor output is accessible. Omit unknown fields. Cached input is included in total input tokens. Use `--phase` if the item has already advanced since the run. Avoid double-counting a parent session total that includes child runs.

```sh
python tools/harness.py usage record WI-1 --run export-t03-01 --role backend-engineer --source measured --input 3400 --cached-input 1200 --output 610 --phase planned
python tools/harness.py usage record WI-1 --run export-qa-01 --role qa-engineer --source unavailable
python tools/harness.py usage report WI-1 --json
```

The report groups measured, estimated, and unavailable runs and shows missing token fields. A crashed command may leave a `.harness-*.lock` file in `docs/work-items/`. Confirm the named writer has exited before removing that specific lock and retrying.
