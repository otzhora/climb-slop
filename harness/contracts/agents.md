# Agent contract

The owner sets intent, approves the reviewed plan before implementation, and decides consequential changes to product scope, agreed architecture, material cost, data exposure, and release authority. The lead resolves reversible details in scope, owns the shared records and integrated result, and asks a focused question when an owner decision is required. After three plan-review turns, the owner decides whether to request revisions or explicitly accept the open findings.

## Delegation

Use a fresh agent for each runnable implementation unit where the host permits. A runnable unit has an observable outcome, a defined editing boundary, the upstream inputs it needs, and a way to check the result. Split the plan by those boundaries. Start units as their dependencies become ready and keep parallel writers on disjoint paths or isolated worktrees.

Use `python tools/harness.py brief WI-1 TASK-3` to extract that worker's brief. Run it in a fresh session with the repository path and the relevant role brief. Each task provides the necessary criteria and context pointers. The worker can read targeted excerpts when it has a concrete question. Keep overall sequencing and integration context with the lead. Reviewers and QA receive the integrated change and relevant acceptance criteria.

The worker returns its changes or findings, observed checks, consequential decisions and rationale, and usage where attributable. Engineers work tests-first and return red and green evidence or the lead-approved exception and substitute check. The lead appends the shared log and advances the work item. Route changed trust boundaries or sensitive data handling through the security reviewer. Use distinct plan review, code review, and QA workers when the host supports them. When a review must run in the same session, record who performed it and the scope examined.

## Keep context small

Load one role and the relevant skill. Start with a single work unit or review scope and only the linked standards or decisions that affect it. Prefer precise file or section pointers over copying entire documents. When planning, make the task brief self-contained enough to identify what done looks like and where to get a missing input. Keep the worker return short and preserve material details in the work-item records.
