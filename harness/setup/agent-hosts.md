# Adapt the harness to your agent host

The CLI, lifecycle, and delivery records work with any host that can run Python and Git. `harness/roles/` contains canonical task instructions. `harness/skills/` contains on-demand workflows. Give the host a short root instruction that points to `harness/contracts/agents.md` and `harness/contracts/workflow.md`.

## Codex

Install the personal launch skill once from your local harness checkout:

```sh
python harness/integrations/codex/setup.py install-skill --apply
```

It registers `project-from-harness` in your user skill directory and records the current checkout as the source. Open a new local Codex project and say “Take my harness template and let’s cook a project from it.” `$project-from-harness` also invokes it explicitly. Supply the product idea in the same message to start the roadmap after setup. If the checkout moves, update `source.json` beside the installed skill or provide the new source in your request. If the skill does not show up, restart Codex. [Codex skill discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills).

### Work on the harness from a project

The skill attaches the harness at `.harness` as a Git submodule. The product stores its docs, local check settings, and a small `tools/harness.py` launcher. The launcher, native skill entries, and role profiles use the pinned submodule's current code and instructions.

To bootstrap manually from the harness checkout, use `python harness/integrations/codex/setup.py attach-project /path/to/project --apply`. Omit `--apply` to preview. Pass `--url <clone-url>` to use an explicit source. By default the script uses `origin` when the local commit is on an `origin` tracking branch, or the committed local checkout for unpublished work. A local `.gitmodules` URL is usable on that machine. Publish the pinned harness revision and run `git submodule set-url .harness <clone-url>` before sharing such a project across machines. Another checkout can initialize a published pin with `git submodule update --init -- .harness`.

From the product root, create a harness branch and commit inside it:

```sh
git -C .harness switch -c improve-harness
# Edit files under .harness, then stage the intended files inside it.
git -C .harness add -- harness/skills/long-plan/SKILL.md
git -C .harness commit -m "Refine roadmap guidance"
```

Publish that harness revision if others need it. To make the product use the new revision, stage `.harness` in the **product** repository and commit the updated pin there. A cloned submodule may start on a detached HEAD, so create or switch to a branch before making changes. For a private harness remote, configure a GitHub Actions `HARNESS_READ_TOKEN` with read access to the harness as well as the product for the generated project workflow.

For an older project with copied harness files, compare its CLI and profiles against the template before adopting the submodule. Preserve project records and local settings, and move any reusable changes into the harness repository. After resolving the reported `tools/harness.py` collision, run `attach-project` again and reconcile the old project-local profiles with the generated entries. The initializer preserves existing files.

For a project intentionally using copied files, `python harness/integrations/codex/setup.py configure-project --apply` installs its native profiles. For a submodule project, use `python .harness/harness/integrations/codex/setup.py configure-project --target . --apply` to install newly added profiles.

For a custom native role, create `.codex/agents/<role>.toml` and set `name`, `description`, and `developer_instructions`. For example:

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
