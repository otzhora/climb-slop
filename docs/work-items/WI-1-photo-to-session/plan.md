# WI-1 — Discovery plan

Use the [draft project outline](../../idea/discovery.md) as a starting point. Review the product case, pressure-test the proposed architecture against realistic gym scenarios, and reconcile both into a recommendation for the owner. The roadmap will place discovery before any website build.

## TASK-1 — Test the product case on paper

### Outcome

AC-1 and AC-2. Identify the first user and their current alternatives. Compare photo-first and quick-log-first across first use, repeat use, and a wall reset. Recommend a testable product promise and the evidence that would change it.

### Scope and context

Own the audience, market comparison, and workflow sections of [the outline](../../idea/discovery.md). Use [INT-1](../../idea/intents/INT-1-digitized-bouldering-gym.md) and [INT-2](../../idea/intents/INT-2-mobile-first-website.md). Use official descriptions for competitor capabilities and label the remaining claims as hypotheses. Compare the effort to log a known climb, an unmapped climb, and a second climb from the same photo.

### Checks and return

No runtime behavior changes, so propose a tests-first exception for this document. As the substitute, trace each competitor claim to its source and walk both flows through those three cases and a reset. Return the comparison, recommendation, and remaining unknowns.

## TASK-2 — Pressure-test the architecture

### Outcome

AC-3. Outline the data and component boundaries for the recommended pilot and the path to shared walls. Explain local versus hosted data, reset behavior, photo and log ownership, and where computer vision could assist.

### Scope and context

Use the product comparison from TASK-1 and the scenario walkthrough in the outline. Own the architecture section of [the outline](../../idea/discovery.md) and [ADR-1](../../arch/ADR-1-pilot-data-boundary.md). Keep the ADR proposed until the owner accepts the tradeoff. Examine partial resets, ambiguous holds, storage loss, and a second climber logging a published problem with private notes.

### Checks and return

No production code is in scope. As a substitute for a failing runtime test, trace the same log through a grade correction, a real hold change, and a second-device read of a published climb. Record how the current and historical identities resolve. Return the data model, architectural options, and the conditions for changing the pilot data boundary.

## TASK-3 — Give the owner a build decision

### Outcome

AC-4. Connect the findings to a small validation plan, with clear measures and a decision about what should be built first.

### Scope and context

After TASK-1 and TASK-2, own the validation section of [the outline](../../idea/discovery.md) and align the [roadmap](../../idea/roadmap.md). For future fieldwork, describe how to observe willing climbers and staff without recruiting or collecting photos in this item. Treat proposed timings and sample sizes as pilot targets.

### Checks and return

Use a documentation check in place of a failing runtime test. Confirm that each proposed validation activity addresses a named risk and has an observation that would change the next build decision. QA should independently read the outline and ADR, trace one climb through the candidate workflows and a reset, and record a result for every acceptance criterion. Run the harness record check and full suite before handoff.
