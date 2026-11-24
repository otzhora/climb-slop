# Start a new project

Create or clone a Git repository for the product. From a copy of the harness, preview and apply the scaffold with `python tools/harness.py init /path/to/project` and `python tools/harness.py init /path/to/project --apply`.

You can also use the harness as the starting checkout for a new product. In that checkout, run `python tools/harness.py init . --apply` to generate its project records and project CI workflow. Keep the harness template checkout separate if you want to reuse it as an installation source.

1. Fill in `docs/idea/idea.md` and `docs/idea/roadmap.md`. Ask the lead to use `intent` for the first concrete request and `new` for the first work item.
2. Adapt the roles and skills for your [agent host](agent-hosts.md). Choose the application stack and record the agreed architecture decisions through `adr`.
3. Configure the actual project checks in `harness.toml` and put their environment requirements in `docs/standards/STD-1-testing.md`. Add the stack setup to GitHub Actions and adjust its branch filter and runner as needed.
4. Activate the hook with `git config --local core.hooksPath .githooks`. Track its executable bit with `git add --chmod=+x .githooks/pre-commit`. Configure GitHub to require the project workflow check if you want to gate merges.
5. Run `python tools/harness.py check` and `python tools/harness.py test --full`. Use the [work-item contract](../contracts/workflow.md) to start delivery.
