# Product roadmap

## Direction

Make the digital wall enjoyable to explore and use. Start with a mobile-first website for one gym. Move between walls, zoom into photos or a panorama, see recognized holds, and mark problems so each line is easy to find on the wall. The owner has never seen KAYA or Stōkt used at their gym. The first build is for someone who wants to explore and mark their own gym wall. [INT-4](intents/INT-4-digital-wall-first.md) · [INT-5](intents/INT-5-large-wall-capture.md) · [INT-2](intents/INT-2-mobile-first-website.md)

## Now

- **RM-9 — Explore a digital gym wall and mark a problem.** From one demo gym, open either of two wall sections and zoom to individual holds. Assemble two overlapping photos of a large wall on-device, correct hold suggestions, and mark a problem that spans the join. Browse separate linked panels when automatic alignment fails. [WI-2](../work-items/WI-2-digital-gym-wall/spec.md) · [ADR-2](../arch/ADR-2-browser-wall-processing.md)

## Next

- **RM-4 — Improve hold recognition on more walls.** Once the first recognition pass works, use its misses and false positives to choose photos with harder conditions, such as chalk, shadows, or neighbouring holds. Measure whether people need fewer corrections across those conditions.
- **RM-6 — Make one gym's walls and problems reusable.** Once browsing and marking work, add persistent editing and a small wall and problem catalog. A maintainer can reopen, correct, and retire a problem after a reset. Explore publishing when a gym has someone who can keep the catalog current.

## Later

- **RM-10 — Browse corners and larger groups of wall photos.** Revisit after the two-photo prototype reveals where linked panels interrupt exploration. Try a simple spatial layout before investing in 3D reconstruction.
- **RM-5 — Suggest problem groups.** Once individual holds are reliable, see whether color or other cues would save taps in gyms that use those cues. Check chalked and mixed-color holds and keep assignment editable.
- **RM-1 — Log an attempt or send on a marked problem.** Revisit once people find and reuse marked problems. Test picking a problem during a session and finding the result again later.
- **RM-2 — Keep a session history.** Revisit when climbers depend on saved outcomes. Check that history survives resets and distinguishes attempts, sends, and flashes.
- **RM-3 — Add climb context.** Revisit when climbers have enough recorded sessions to see whether grade, angle, and movement tags help them track progress.
- **RM-7 — Expand gym management.** Revisit staff controls, contributor corrections, and multiple gyms after one maintained catalog proves useful.

## Completed discovery

- **RM-8 — Define the product and architecture.** WI-1 compared existing tools, two logging workflows, and storage options. Its logging walkthrough and the proposed pilot data boundary remain references for the future logging slice. [WI-1](../work-items/WI-1-project-discovery/spec.md) · [Discovery](discovery.md) · [ADR-1](../arch/ADR-1-pilot-data-boundary.md)
