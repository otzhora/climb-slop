# STD-1 — Testing and verification

Set the project commands in `harness.toml`. Keep the `quick` checks suitable for pre-commit. Add slower checks to `full`, and record representative environments or setup below.

Exercise the changed behavior through its normal entry point. Capture observed results against acceptance criteria in the work item's `verify.md`.

For behavior changes, write or update the smallest representative test first. Run it to observe the expected failure, implement the change, and rerun the same test to green before refactoring. Record the commands, observed results, and criterion or task in the implementation evidence. If a failing test is genuinely inapplicable or infeasible, have the lead record the specific reason and the substitute check before making the change.

<!-- Add project-specific runtime, fixtures, commands, and review requirements. -->
