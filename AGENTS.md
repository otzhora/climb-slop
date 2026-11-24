# Repository instructions

Read [the work-item workflow](harness/contracts/workflow.md) and [the agent contract](harness/contracts/agents.md) for project delivery. Use `python tools/harness.py` for typed records, lifecycle changes, worker briefs, and usage logging. Read the current brief or work item and fetch linked decisions and standards as needed.

In an initialized project, start product work from the indexes under `docs/`. Keep records and evidence there. Run `python tools/harness.py check` and `python tools/harness.py test --full` before handoff.

When developing the harness template itself, keep project scaffolds under `harness/templates/`. Exercise project initialization and delivery in a separate test repository. Run `python tools/harness.py test --full`.
