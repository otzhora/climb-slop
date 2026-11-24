# Adapt the harness to your agent host

The CLI, lifecycle, and delivery records work with any host that can run Python and Git. `harness/roles/` contains canonical task instructions. `harness/skills/` contains on-demand workflows. Give the host a short root instruction that points to `harness/contracts/agents.md` and `harness/contracts/workflow.md`.

## Codex

Install each desired `harness/skills/<skill>/SKILL.md` as `.agents/skills/<skill>/SKILL.md` in the **project** repository. Merge with any existing skills before activating duplicates. The skill names and descriptions are already in frontmatter.

For a native role, create `.codex/agents/<role>.toml` in the project and set `name`, `description`, and `developer_instructions`. Use the role filename stem as its name, a short routing description, and the text from the corresponding Markdown brief as its instructions. For example:

```toml
name = "code-reviewer"
description = "Review an integrated change against its acceptance criteria."
developer_instructions = """
Read harness/roles/code-reviewer.md and follow it for the assigned review brief.
"""
```

Ask the lead to open independent workers with `python tools/harness.py brief WI-1 TASK-1` output, the repository location, and an assigned role. [Codex subagent configuration](https://learn.chatgpt.com/docs/agent-configuration/subagents) · [Skill format](https://learn.chatgpt.com/docs/build-skills).

## Other hosts

Map each role to the host's worker profile or prepend its Markdown brief to a fresh task. Register skill files in the host's discovery system or link the corresponding `SKILL.md` in its root instructions. Use `brief` for the worker payload. In a single-session runtime, execute the same task boundaries and log the review provenance. Track actual usage when the host exposes attributable totals.
