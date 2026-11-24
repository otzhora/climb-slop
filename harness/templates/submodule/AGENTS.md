# Repository instructions

The product owns its records under `docs/`. Read the [work-item workflow](.harness/harness/contracts/workflow.md) and [agent contract](.harness/harness/contracts/agents.md) for delivery. Run `python tools/harness.py` for lifecycle commands and `python tools/harness.py check` and `python tools/harness.py test --full` before handoff.

The harness is a separate Git repository at `.harness`. Edit harness code, templates, roles, and skills there. Commit harness changes inside that repository first, then stage `.harness` in the product repository to advance its pinned revision.
