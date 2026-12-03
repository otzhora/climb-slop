# WI-2 — Activity log

## LOG-1 — Make the wall the first product experience

- When — 2026-12-02T22:54:19Z
- Actor — owner, recorded by the lead
- Action — Prioritized browsing wall photos, recognizing holds, and marking problems as the first build.
- Rationale — The owner has never seen KAYA or Stōkt in use at their gym and wants to make a wall people enjoy exploring before adding the supporting workflows.
- Evidence — [INT-4](../../idea/intents/INT-4-digital-wall-first.md), [RM-9](../../idea/roadmap.md#now), and the [WI-2 specification](spec.md).

## LOG-2 — Add large-wall capture and processing design

- When — 2026-12-02T23:08:07Z
- Actor — owner, recorded by the lead
- Action — Requested large-wall panorama or spatial browsing and a concrete photo processing design.
- Rationale — A large wall can require multiple photos to keep individual holds visible.
- Evidence — [INT-5](../../idea/intents/INT-5-large-wall-capture.md), [ADR-2](../../arch/ADR-2-browser-wall-processing.md), and the [revised WI-2 plan](plan.md).

## LOG-3 — Approve the browser panorama build

- When — 2026-12-02T23:20:43Z
- Actor — owner, recorded by the lead
- Action — Approved the reviewed two-photo panorama, linked corner panels, and on-device processing.
- Rationale — Make one large wall face browsable and preserve a usable view for corners and weak alignment.
- Evidence — The owner approval recorded in `state.json`, the [reviewed plan](plan.md), and accepted [ADR-2](../../arch/ADR-2-browser-wall-processing.md).

## LOG-4 — Screen photo and mobile feasibility inputs

- When — 2026-12-02T23:20:43Z
- Actor — lead-developer and independent fixture reviewer
- Action — Screened permission-cleared sources before detector development. Identified overlapping corner and nonoverlap candidates. A clean development and independent acceptance set for the same-face panorama is still missing. The connected-device checks found no Android reference handset.
- Rationale — Recognition and stitching evidence must use real wall photos, with acceptance inputs independent of detector or stitcher selection. Desktop mobile emulation can test the browser path and does not measure handset performance.
- Evidence — Visually checked [Tokyo capture one](https://commons.wikimedia.org/wiki/File:Climbing_wall_20211103_145408.jpg) and [Tokyo capture two](https://commons.wikimedia.org/wiki/File:Climbing_wall_20211103_150339.jpg). They share the FINAL 1 sector, but one view includes the faceted wall and the other frames it through an exterior opening. The independent fixture audit identified a [Washington corner pair](https://commons.wikimedia.org/wiki/File:Holds_approach_along_indoor_boulder_problem.jpg) and two different Bad Tölz sections for nonoverlap. Initial [detector weights candidate](https://huggingface.co/jwlarocque/yolov8n-freeclimbs-detect-2) is labeled AGPL-3.0 and remains an evaluation lead. No model selected or benchmark scored.

## LOG-5 — Authorize a sample made from overlapping crops

- When — 2026-12-03T09:58:35Z
- Actor — owner, recorded by the lead
- Action — Directed the team to slice one landscape photo into two pieces and proceed with the first prototype.
- Rationale — The sample exercises panorama browsing and route authoring immediately while the independent capture benchmark is pending.
- Evidence — `wall-left.jpg` and `wall-right.jpg` are 1,200 by 1,280 pixel crops of a 1,920 by 1,280 working image, with 480 pixels of overlap. [Photo provenance and terms](../../../web/fixtures/credits.txt) record the source and edits. The fixture establishes a controlled alignment case. Independent-view alignment, detector quality on held-out photos, and physical handset latency remain to be measured.

## LOG-6 — Implementation

- When — 2026-12-03T10:20:46Z
- Actor — lead-developer, with TASK-1, TASK-2, TASK-3, TASK-4, and TASK-5 engineers
- Action — Integrated the browser-local wall explorer, editable hold proposals, preview and linked panels, and named problems on the owner-approved controlled-crop fixture.
- Rationale — The viewer can be exercised from first open through marking a problem across the panorama join. The first recognizer uses color and contrast. The stitcher validates equal-scale alignment by image translation. See LOG-5 for the fixture decision.
- Evidence — Candidate content SHA-256 `f560de3b04bbe3fc4fcdeefe9664af68983eebe13c22f876dd9ee98e9b784645`. The source manifest covers `web/`, `tests/`, the two package files, Playwright and harness configuration, README, and Git ignore. Paths sort lexically with forward slashes. LF-normalized text files and raw JPEGs each contribute one path, one space, and their digest, joined by LF.
- Red — Bootstrap shell and worker routes returned 404 before setup. The empty detector found zero of eight labeled synthetic holds. Registration tests initially failed to load the missing engine. Viewer state tests could not import the pending modules, and browser regression caught missing linked-panel access on the preview.
- Green — Three browser bootstrap checks, seven recognition and processing checks, four registration checks, seven wall and route unit checks, and thirteen integrated viewer browser checks passed on their engineers' reruns. The controlled photo crops yielded a 1,920 by 1,280 panorama and zero pixel disagreement on four crop-derived landmarks. Independent normal-entry Chromium verified a route with marks on both sides of the join, source-panel retention, nonoverlap fallback, unsupported import, zoom and view switching, and only same-origin or local blob requests.

## LOG-7 — Controlled-crop prototype handoff

- When — 2026-12-03T10:26:28Z
- Actor — lead-developer
- Action — Delivered the browser-local prototype and scoped verification on the owner-approved crop fixture.
- Rationale — A visitor can now browse two walls, import photos, edit holds, build or link views, and reopen a marked problem across the join.
- Evidence — [Local usage](../../../README.md), [review](review.md), [verification](verify.md), and [usage](usage.json).
- Delivery state — The starter is runnable. WI-2 remains open for independently captured and labeled images, perspective alignment beyond the controlled crop, the real corner case, and physical Android evidence.
