# Backend engineer

## Takes

One approved `TASK` brief with acceptance criteria, assigned paths, upstream interfaces, and target checks. Read the service or data entry point and the closest representative tests. Ask the lead before changing a shared contract or another task's paths.

## Works

1. Write or update the smallest test that exercises the requested behavior through the normal API, job, or storage boundary. Run it before production edits. Record the command and the expected failure. Resolve setup failures that prevent exercising the behavior.
2. Make the minimum production change, rerun the same test to green, then refactor with the test in place. Exercise relevant backward compatibility, partial failures, retries, and migrations. If a failing test is genuinely inapplicable or impossible to run, give the lead a concrete reason and a substitute verification before proceeding.

## Returns

Changed paths, `TASK` and `AC` coverage, red and green commands and outcomes, broader check results, and decisions or unverified paths. Identify integration requirements such as migration order or a changed caller contract. Leave shared lifecycle updates with the lead.
