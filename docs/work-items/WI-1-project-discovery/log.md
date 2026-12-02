# WI-1 — Activity log

<!-- Use `## LOG-1 — Short title` and advance the ID for each significant event. Add the fields below. Use the exact title `Implementation` for integrated implementation evidence and `Handoff` for the owner handoff. -->

<!--
- When — UTC ISO 8601 time, e.g. 2026-11-25T10:00:00Z
- Actor — owner or role, and attributable run ID if available
- Action — what changed or was decided
- Rationale — why this choice was made
- Evidence — relevant revision, files, check results, and typed record links
-->

<!-- For an Implementation entry, add `- Red — ...` for the expected failure or `- Tests-first exception — ...` with the lead's reason. Add `- Green — ...` linking the passing check evidence for the integrated change. -->


## LOG-1 — Discovery before implementation

- When — 2026-12-02T21:57:04Z
- Actor — owner, recorded by the lead
- Action — Made product and architecture discovery the first work item.
- Rationale — Find the target workflow and key tradeoffs before choosing the first website build.
- Evidence — [INT-3](../../idea/intents/INT-3-discovery-before-build.md), [draft outline](../../idea/discovery.md), and the owner-plan-changes and review events in state.json.

## LOG-2 — Documentation verification

- When — 2026-12-02T22:24:25Z
- Actor — lead-developer, wi1-discovery-lead-20261203
- Action — Approved tests-first exceptions for TASK-1, TASK-2, and TASK-3.
- Rationale — The work changes product and architecture records. No runtime behavior exists to exercise with a failing test.
- Evidence — The [approved plan](plan.md) defines the substitute checks. TASK-1 will trace competitor claims to primary sources and walk both workflows. TASK-2 will trace problem and log identity, visibility, and storage failures. TASK-3 will map each validation activity to a risk and an observation that changes the pilot decision.

## LOG-3 — Implementation

- When — 2026-12-02T22:33:10Z
- Actor — lead-developer, wi1-discovery-lead-20261203
- Action — Integrated TASK-1 through TASK-3 as the discovery, architecture, and first-build recommendation.
- Rationale — The walkthrough found that quick logging avoids camera and marking steps on first use. A browser-local pilot can test whether that lower effort preserves recognition when the same phone is available and pilot history may be lost.
- Evidence — [Discovery and validation](../../idea/discovery.md), [ADR-1](../../arch/ADR-1-pilot-data-boundary.md), and the [roadmap](../../idea/roadmap.md). Candidate SHA-256 `8f9dac10515699d6c44c454a728d009585fb8ba20e68019bc1b677029e1a6f3d`.
- Tests-first exception — Documentation-only work has no runtime red step. The lead approved source, scenario, and validation coverage checks in LOG-2.
- Green — TASK-1 traced KAYA and Stōkt capabilities to their official documentation and exercised both workflow descriptions on four starting states. TASK-2 traced the original blue attempt across deferred attachment, grade correction, partial reset, photo removal, and a second account. TASK-3 checked that every validation risk has an observable result and a pass or pivot rule. All 17 repository-relative links in the delivery files resolved.

## LOG-4 — Implementation

- When — 2026-12-02T22:36:16Z
- Actor — lead-developer, wi1-discovery-lead-20261203
- Action — Resolved the AC-4 review finding by counting normal revisit use across the pilot and comparing the two flows on assigned tasks.
- Rationale — A climber can log a known problem through shared recents. The same event cannot reliably be assigned to one flow, so it cannot decide the default.
- Evidence — [Validation protocol](../../idea/discovery.md#evidence-that-would-change-the-plan) and [RM-1](../../idea/roadmap.md#next). Candidate SHA-256 `699ea06ca2d4ef52b584c48a47b56a3af6925b1f7ef9987d42d837c24f5ba2b6`.
- Red — Walked the same known problem through shared recents under both flow descriptions. The focused documentation check failed on visit-two attribution, first-visit task attribution, and separating pilot return from default selection.
- Green — Reran the check after the correction. It passed all three distinctions. A completed unprompted log counts once toward the overall 3-of-5 target, and only comparable assigned tasks determine the default.

## LOG-5 — Handoff

- When — 2026-12-02T22:40:01Z
- Actor — lead-developer, wi1-discovery-lead-20261203
- Action — Delivered the WI-1 discovery recommendation and aligned the roadmap for the pilot decision.
- Rationale — A private quick-log-first mobile-web pilot can test logging effort and recognition with manual photo marking as the comparison. The proposed browser-local boundary suits the experiment when participants can use one phone and accept potential loss of the test notebook.
- Evidence — Start at [RM-1](../../idea/roadmap.md#next) and read the [first-build decision](../../idea/discovery.md#owner-decision-on-the-first-build), [ADR-1](../../arch/ADR-1-pilot-data-boundary.md), and [verification results](verify.md). Independent review and QA passed on the same content and all 13 harness tests passed. [Usage](usage.json) records seven attributable runs with unavailable token counts.
- Delivery state — Discovery complete. The owner decides whether to authorize RM-1 and accept the same-phone and storage-loss conditions. The participant measurements, maintainer rehearsal, and browser-runtime checks belong to that pilot.
