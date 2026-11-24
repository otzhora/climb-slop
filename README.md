# Agent SDLC harness

Turn one product intent into reviewed and verified software. Review the plan, get owner approval, then cycle through tests-first implementation, code review, and QA until the candidate passes. The project keeps decisions and evidence in `docs/`. This repository ships the CLI, contracts, role briefs, skills, scaffold templates, and Git integrations.

- [Start a new project](harness/setup/new-project.md).
- [Adopt the harness in an existing repository](harness/setup/existing-project.md).
- [Adapt the roles and skills to your agent host](harness/setup/agent-hosts.md).
- [Start from Codex and edit the harness as a submodule](harness/setup/agent-hosts.md#codex).
- [Set project direction and build a feature roadmap](harness/skills/long-plan/SKILL.md).
- [Read the project layout and lifecycle contract](harness/contracts/workflow.md).
- [Use the CLI reference and worked delivery](harness/setup/cli.md).

## First delivery

Use Python 3.11+ and Git. From the harness directory, initialize a Git repository with `--apply` after reviewing the preview.

```sh
python tools/harness.py init /path/to/project
python tools/harness.py init /path/to/project --apply
```

Then run these commands in that project:

```sh
python tools/harness.py intent account-export --title "Export account data" --what "Download a copy of my account data" --why "Keep a portable copy"
python tools/harness.py new account-export --title "Deliver account export" --intent INT-1
python tools/harness.py status WI-1
```

For an agent-led start, give the lead your intended outcome and why it matters. The lead captures both, scopes the first work item, and follows the [delegation contract](harness/contracts/agents.md) through handoff.
