# Product roadmap

## Direction

Learn whether a mobile-first website can make ordinary indoor bouldering climbs easy to log and recognize later. Start with individual value at a commercial gym, then use evidence to decide whether to invest in shared walls or hold detection. The direction comes from [INT-1](intents/INT-1-digitized-bouldering-gym.md), the website format from [INT-2](intents/INT-2-mobile-first-website.md), and discovery-first sequencing from [INT-3](intents/INT-3-discovery-before-build.md).

## Now

- **RM-8 — Define the product and architecture.** Compare target users and alternatives, outline two logging workflows and the data behind them, and give the owner a validation plan and a decision about which pilot to run. [WI-1](../work-items/WI-1-project-discovery/spec.md) · [Draft outline](discovery.md) · [ADR-1](../arch/ADR-1-pilot-data-boundary.md)

## Next

- **RM-1 — Test the smallest logging workflow.** Use discovery to choose between photo-first and quick-log-first. Verify that a climber can identify one problem, log it during a session, and find it again later. Choose the exact input and storage scope after RM-8.
- **RM-2 — Keep a session history.** After RM-1, verify that a climber can revisit two sessions and distinguish attempts, sends, and flashes. Validate how history survives a reset and revisit durability before asking users to depend on it.
- **RM-3 — Add climb context.** Evaluate whether wall angle or movement tags help climbers answer a real question about their progress across sessions. Try simple filters once logs contain enough relevant climbs.

## Later

- **RM-4 — Suggest holds from a photo.** Revisit when manual selection is a measured barrier. Compare corrected identification and time against manual marking on a representative photo set.
- **RM-5 — Suggest climbs by color.** Revisit after hold suggestions work reliably and a gym confirms sets are grouped by color. Test chalked and mixed-color holds before relying on grouping.
- **RM-6 — Share one gym's walls and problems.** Move this up if discovery shows pre-seeded walls drive use. Pilot with an identified maintainer who can keep one wall current. A second climber should be able to log a published problem from their own phone without losing private log history on reset.
- **RM-7 — Expand gym management.** Revisit staff publishing controls, contributor corrections, and multi-gym discovery after a shared pilot shows how wall updates are maintained and who values the service.
