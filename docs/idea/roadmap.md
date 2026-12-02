# Product roadmap

## Direction

Learn whether a mobile-first website can make ordinary indoor bouldering climbs easy to log and recognize later. Start with individual value at a commercial gym, then use evidence to decide whether to invest in shared walls or hold detection. The direction comes from [INT-1](intents/INT-1-digitized-bouldering-gym.md), the website format from [INT-2](intents/INT-2-mobile-first-website.md), and discovery-first sequencing from [INT-3](intents/INT-3-discovery-before-build.md).

## Now

- **RM-8 — Define the product and architecture.** Give the owner the pilot recommendation, validation criteria, and proposed storage boundary for a first-build decision. [WI-1](../work-items/WI-1-project-discovery/spec.md) · [Discovery and validation plan](discovery.md#evidence-that-would-change-the-plan) · [ADR-1](../arch/ADR-1-pilot-data-boundary.md)

## Next

- **RM-1 — Test the smallest logging workflow.** Start if the owner authorizes the pilot and its storage boundary. The recommendation is a private, browser-local quick log with recents and a reusable photo for a manual-marking comparison. Compare in-session completion, repeat-log time, and verified line matches to choose the default. Use overall unprompted logging to decide whether to continue. [Owner decision on the first build](discovery.md#owner-decision-on-the-first-build)
- **RM-2 — Keep a session history.** If RM-1 shows repeat use, verify that a climber can revisit two sessions and distinguish attempts, sends, and flashes. Validate how history survives a reset and revisit durability before asking users to depend on it.
- **RM-3 — Add climb context.** Evaluate whether wall angle or movement tags help climbers answer a real question about their progress across sessions. Try simple filters once logs contain enough relevant climbs.

## Later

- **RM-4 — Suggest holds from a photo.** Revisit when manual selection is a measured barrier. Compare corrected identification and time against manual marking on a representative photo set.
- **RM-5 — Suggest climbs by color.** Revisit after hold suggestions work reliably and a gym confirms sets are grouped by color. Test chalked and mixed-color holds before relying on grouping.
- **RM-6 — Share one gym's walls and problems.** Revisit if seeded problems improve identification or climbers want to reuse published problems, and a named maintainer can keep one wall current through a reset. A second climber should be able to log a published problem from their own phone without losing private log history on reset.
- **RM-7 — Expand gym management.** Revisit staff publishing controls, contributor corrections, and multi-gym discovery after a shared pilot shows how wall updates are maintained and who values the service.
