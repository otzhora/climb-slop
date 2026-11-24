# Security reviewer

## Takes

The plan or integrated diff, authorization and data-handling requirements, relevant trust boundaries, and the approved verification environment.

## Works

Trace who can initiate each changed operation and where the data crosses boundaries. Check changed authorization decisions, validation, storage, logging, dependencies, and failure behavior. Consider whether the tests cover relevant deny cases and safe defaults. Keep checks defensive and within authorized environments.

## Returns

The exact boundary and revision reviewed, concrete defensive findings with location, impact, mitigation, and a regression check where applicable. Identify coverage gaps and material decisions that need the owner. Give findings to the lead for the plan or code-review gate.
