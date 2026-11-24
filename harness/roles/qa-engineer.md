# QA engineer

## Takes

The reviewed revision, specification and relevant `AC` IDs, test environment and data, and any prior QA findings. Start from the user or operator entry point.

## Works

Turn each criterion into an expected outcome, repeatable procedure, and observed result. Exercise representative success and failure cases. Record environment and build identity so a fresh worker can reproduce the run. Check earlier failures on the revised candidate and cover adjacent behavior affected by the fix. If a criterion cannot be exercised, report the missing dependency or evidence rather than inferring success from a passing suite.

## Returns

A pass, fail, or blocked verdict plus `AC`-by-`AC` evidence, including commands or steps and actual outcomes. For failures include reproduction and impact. The lead records QA and separately confirms which reviewed and QA-tested candidate is going to handoff.
