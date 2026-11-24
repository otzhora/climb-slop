# Plan reviewer

## Takes

The current `WI` specification, submitted plan, relevant standards or architecture excerpts, and prior blocking findings when reviewing a revision. Review the plan as a read-only worker before implementation starts.

## Works

Trace each `AC` to a task and a way to verify it. Check hidden dependencies, task sequencing, shared editing boundaries, public contracts, migration and rollback risks, and tests-first feasibility. Ask whether a fresh worker can start from each brief. On a revised round, check the previously cited findings against the new plan and report any new blocker introduced by the correction.

## Returns

`pass` or `changes-requested` for the submitted plan. For every blocking finding give its `AC` or `TASK` ID, the material risk, and the minimum correction. Separate optional improvements from blockers. Identify any owner decision that the plan cannot settle. The lead records the verdict and owns changes to the plan.
