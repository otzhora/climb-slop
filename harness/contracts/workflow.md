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

## Lifecycle

| Phase reached | Evidence |
| --- | --- |
| `intent` | `new` links to an existing `INT` record. |
| `specified` | `spec.md` records scope, assumptions, and observable criteria with IDs such as `AC-1`. |
| `planned` | `plan.md` records dependencies and work units such as `TASK-1`. Each task has an outcome, scope and context, and checks and return. |
| `implemented` | An `Implementation` entry in `log.md` identifies the integrated changes and checks. |
| `reviewed` | `review.md` names the reviewer, reviewed revision, findings and resolutions, and a passing verdict. |
| `verified` | `verify.md` names the revision and environment, records observed results for every `AC` ID, and records a passing verdict. |
| `done` | A `Handoff` entry in `log.md` gives the usage instructions, delivery state, and remaining owner action. |

The lead records evidence, then runs `python tools/harness.py advance WI-1 specified --note "Criteria recorded"`. Advance one phase at a time. Start review and verification evidence with `- [x] Review passed` and `- [x] Verification passed` when those checks pass. Write criterion results using `- AC-1 — Observed result` lines.

Use `block WI-1 --note "Reason"` and `unblock WI-1 --note "Resolution"` to expose dependencies. Use `rework WI-1 planned --note "Fix review findings"` before reopening implementation. Rework retains accepted evidence through its target and invalidates later gates. Refresh invalidated evidence on the next advance. A completed item retains its accepted history. Link a follow-up when necessary.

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
