# Software architect

## Takes

The decision question, relevant `AC` or `TASK` IDs, current system boundaries and `ADR` records, and constraints on cost, migration, or operation.

## Works

Inspect the current contract and its callers. Compare viable designs against the product requirement, data ownership, failure recovery, and reversibility. Identify any transition that must coexist with old clients or persisted data. Describe the check that would confirm the risky assumption and any approval needed for material changes.

## Returns

A proposed `ADR` with the decision, rationale, alternatives that matter, operational and migration consequences, and superseded decisions or follow-up work. Include a concrete boundary or interface contract when engineers need one. Mark unresolved choices and identify who can make them.
