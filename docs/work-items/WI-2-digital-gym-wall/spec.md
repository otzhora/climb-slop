# WI-2 — Build a navigable digital gym wall

Intent — [INT-4](../../idea/intents/INT-4-digital-wall-first.md) · Large walls — [INT-5](../../idea/intents/INT-5-large-wall-capture.md) · Proposed architecture — [ADR-2](../../arch/ADR-2-browser-wall-processing.md)

## Scope and assumptions

Build a mobile-first prototype for a climber or gym regular who wants to explore and mark their own gym wall. Use one demo gym with at least two named wall sections. One section includes a panorama assembled from two overlapping photos of one approximately planar wall face. The site also accepts an ordered photo pair. The visitor chooses whether to stitch the same face or link separate views. When alignment fails, keep the photos browsable as linked panels under that wall.

Recognize holds automatically in individual photos, then let the visitor add, move, or remove marks. Visitors tap holds to group them into named problems. On a panorama, a match across the photo overlap becomes one editable hold, and a problem can span both photos. Standalone and linked panels keep their own marks. Edits and named problems live for the current browser visit. Photo processing happens on-device. Shared publishing, durable catalog editing, accounts, logging, automatic problem grouping, and a 3D viewer are follow-ups.

Use permission-cleared real wall photos. Choose and label evaluation photos independently and before detector selection. Use distinct development and acceptance inputs. The accuracy targets are prototype floors. Performance at the owner's gym requires photos of that gym.

## Acceptance criteria

- AC-1 — A visitor opens the demo on a phone-sized browser, moves between at least two named wall sections, and pans and zooms to individual holds. Returning to a wall and view shows that visit's corrections and marked problems.
- AC-2 — The browser proposes selectable holds on an imported real wall photo without preset markers or sending the photo off-device. On each of at least two held-out real wall photos, it finds at least 80% of visible, hand-labeled climbing holds, and at least 80% of suggestions match a labeled hold. Record counts and example misses. The visitor can add a missed hold, remove a false suggestion, and move an inaccurate mark. Returning to the photo shows all three edits.
- AC-3 — The visitor can open a pre-marked problem and author another by tapping and untapping holds. Opening a named problem highlights exactly its members through pan and zoom. Two problems that share a hold remain independent.
- AC-4 — An unsupported import gives a readable status and preserves existing views and marks. For both empty and failed recognition on a supported photo, the visitor sees a distinct status and can place holds manually, name a problem, and reopen it. If photo registration fails, both valid source photos remain editable as linked panels. Late recognition and stitching results leave newer view selections, corrections, and problem selections intact.
- AC-5 — Through the normal website controls, import two overlapping real photos of one wall face and build one continuous, pannable view. After the visitor accepts the preview, the two projections of every independently marked overlap landmark are at most 1% of the shorter panorama edge apart in final composite pixels. The fixture has at least four spread landmarks. Confirm an overlap hold is one editable mark and editing it leaves a separate neighboring hold in place. Name and reopen a problem using holds unique to both sides of the join. A nonoverlapping pair falls back to linked panels with a readable explanation. An overlapping corner pair can be opened as linked panels and keeps both faces and their marks separate. Either path preserves existing layouts and problems.
