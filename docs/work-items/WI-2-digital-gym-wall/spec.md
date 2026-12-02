# WI-2 — Build a navigable digital gym wall

Intent — [INT-4](../../idea/intents/INT-4-digital-wall-first.md)

## Scope and assumptions

Build a mobile-first prototype for a climber or gym regular who wants to explore and mark their own gym wall. Use one demo gym and at least two photo-based wall sections. A visitor should be able to browse the gym, recognize a line on the wall, and mark another line by tapping holds. Wall photos and route highlights are the primary interface.

Recognize individual holds automatically. Let the visitor correct suggestions before marking a boulder problem. Problem membership is a manual selection of holds in this slice. A hold can belong to several problems on its photo. An imported photo opens as a separate working view under its wall and keeps its own holds and problems. Both demo and imported views retain corrections and marked problems for the current browser visit. The first pass uses two-dimensional wall photos and local photo processing. A live gym map, shared or durable catalog editing, accounts, session logs, and automatic problem grouping are follow-ups.

Use representative real wall photos cleared for use. Use separate development images and independently labeled holdout photos. Lock the holdout before choosing or tuning the detector, then score the browser's recognition output after selecting the detector. The numerical quality floor below is provisional for WI-2. Measuring performance at the owner's gym requires pictures of that gym.

## Acceptance criteria

- AC-1 — A visitor opens the demo on a phone-sized browser, moves between at least two named wall sections, and pans and zooms the photo to individual holds. Returning to a wall and photo shows that visit's corrections and marked problems.
- AC-2 — When given a real wall photo, the browser processes it on-device and automatically proposes selectable holds without preset markers for that image. On each of at least two held-out wall photos, it finds at least 80% of visible, hand-labeled climbing holds and at least 80% of its suggestions match a labeled hold. Publish the counts and example misses. The visitor can add a missed hold, remove a false suggestion, and move an inaccurate mark.
- AC-3 — On a wall, the visitor can tap and untap holds to mark a problem, give it a name, and open it to highlight exactly its members. Two problems that share a hold remain independent, and their marks stay aligned with the underlying photo through zoom and pan.
- AC-4 — A visitor can open a pre-marked problem before authoring one. An unsupported import provides a readable status and preserves the current photo, holds, and problems. For both a failed detection and an empty result on a supported photo, the visitor sees a distinct status and can add holds manually, name a problem, and reopen it. Late detection results leave newer photos, corrections, and problem selections intact.
