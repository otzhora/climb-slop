# WI-1 — Define the product and architecture

Intent — [INT-1](../../idea/intents/INT-1-digitized-bouldering-gym.md)

First-release format — [INT-2](../../idea/intents/INT-2-mobile-first-website.md)

Discovery-first direction — [INT-3](../../idea/intents/INT-3-discovery-before-build.md)

## Scope and assumptions

Produce a product and architecture outline that explains who Climb Slop could serve, what to test first, and how a mobile-first website could grow into a shared gym catalog. Use public evidence and a documented workflow walkthrough. Plan field validation where public evidence cannot answer the question. Scope is analysis and project records. Production features, deployment, and recruiting are outside this item.

## Acceptance criteria

- AC-1 — Name the first user, their recurring problem, how they handle it today, and what would make this product worth switching to. Compare at least two relevant alternatives from primary sources and distinguish known capabilities from hypotheses about demand and willingness to pay.
- AC-2 — Compare a photo-first flow and a quick-log-first flow. Describe first use, repeat use, and what the climber sees after a wall reset. Recommend the smallest testable promise and identify what evidence could reverse the recommendation.
- AC-3 — Outline a mobile-web architecture and its data model, including who controls photos and log entries, how climbs remain identifiable after resets, and where hold suggestions would fit. Compare local and hosted persistence and document the provisional choice and its conditions in ADR-1.
- AC-4 — Give the owner a validation plan with observable measures, provisional pass or pivot criteria, and a named next decision. Keep research findings separate from field results that still need to be gathered.
