---
name: project-from-harness
description: Start a new Codex project from my harness template or adopt it in the current repository. Use when I say take my harness template, start a project from the harness, or cook a project from it.
---

## Set up the current project

1. Use the current Codex project folder as the destination. Check its Git root, existing files, and any earlier harness setup. If this folder sits inside another Git repository, confirm the intended root before altering that repository. Initialize Git in a new standalone folder with `git init -b main`.
2. Read `source.json` beside this installed skill for the trusted local template checkout. An explicit checkout or URL in the request takes precedence. Pass a requested URL through `--url`; if there is no local bootstrap source, use a temporary checkout of the explicitly supplied URL. If the configured source is unavailable, ask for its new location.
3. Preview `python <source>/harness/integrations/codex/setup.py attach-project <destination>`, then apply with `--apply`. This registers `.harness` as a Git submodule and scaffolds project-owned records and native Codex profiles. Reuse an existing `.harness` pin. For projects that already use the copied harness, follow the migration guidance in `<source>/harness/setup/agent-hosts.md` before replacing any customized files.
4. If a preserved `AGENTS.md` lacks harness links, add links to `.harness/harness/contracts/agents.md` and `.harness/harness/contracts/workflow.md`. Read canonical skills and roles in `.harness/harness/` when native profile writes or discovery are restricted. For changes to the harness itself, make and commit them inside `.harness`; the project tracks the chosen revision as a Git link.
5. Follow the hook and check setup in the matching project setup guide. Preserve an existing hook manager or hook path and integrate the harness checks there. Run the target's `tools/harness.py check` and `tools/harness.py test --full`. Setup authorizes local project scaffolding. Ask for explicit publishing authority before creating or pushing to a remote.

## Start the product conversation

Read `.harness/harness/skills/long-plan/SKILL.md`. If the request already gives a product direction, use it and proceed to the roadmap. If the idea is missing, finish setup and ask who the project is for and what they should be able to do first. With delegated product direction, propose a small useful starting point and record the assumptions. Reuse an existing `INT` record when it matches. For the first work item, follow `.harness/harness/skills/deliver-work-item/SKILL.md` through plan review and owner approval.
