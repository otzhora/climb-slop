# WI-2 — Verification

## QA

- [ ] QA passed

Candidate content SHA-256 — `f560de3b04bbe3fc4fcdeefe9664af68983eebe13c22f876dd9ee98e9b784645`
QA actor — wall_prototype_qa
Environment — Windows Chromium Headless 151.0.7922.34, Pixel 5 emulation at 390 × 844 and DPR 2.75

Independent QA passed the controlled-crop prototype scope approved in LOG-5. Full WI-2 acceptance remains open.

- AC-1 — Opened both named sections through the regular site. A two-finger pinch raised zoom to 203% and a 40 px touch pan moved the image. Returning to Main Overhang restored zoom and the five exact selected Chalk Line marker IDs.
- AC-2 — Exercised real-photo recognition, add, move, remove, and retained edits after wall navigation. In the development overview the worker hit four spot-checked colored holds. The two crops yielded 84 and 93 candidates. QA observed 25 body-free local or blob GETs and no page errors during the acceptance and fallback flow. The two independently labeled recognition holdouts and 80% precision and recall scores remain pending.
- AC-3 — Named QA Across and QA Shared, toggled an extra hold on and off, and verified exact membership across zoom, original-panel navigation, and reopening. The problems shared one hold and retained independent selections.
- AC-4 — Observed distinct unsupported, empty, failed and unavailable paths, successful manual marking, and stale-result guards. An unrelated real sample pair opened as editable linked panels and preserved a panel-local edit and the earlier panorama problem. A delayed decode check confirmed serialized display decoding after changes to the import selection.
- AC-5 — Accepted a 1,920 by 1,280 preview with 140 panorama marks from the owner-approved same-image crop pair. QA named and reopened a problem with holds on both sides of the join and observed that the original two panels stayed available. An unrelated real pair fell back to linked panels with an explanation. Controlled geometry and duplicate tests passed. Separate camera views, independent landmarks, an actual overlapping corner pair, and a physical Android handset remain open.

## Final verification

- [ ] Verification passed

The lead recomputed the same product and test file digest seen by review and QA. On this candidate `python tools/harness.py check --base HEAD`, `git diff --check`, and `python tools/harness.py test --full` passed. The full run included 13 harness tests, 7 Node tests, and 27 pinned Chromium tests. The ordinary site also passed 12 of 12 concurrent startup and reload checks following an isolated parallel-run startup failure reported during review. The independent QA's criterion-level browser probes and Node run completed. Its additional parallel test wrapper did not emit a final summary.

This prototype runs on color- and contrast-based suggestions and translation-only registration for comparable scale and orientation. Full acceptance needs a detector benchmark on independent photos, groundwork for perspective shifts between separate captures, and Android measurements.
