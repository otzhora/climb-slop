# WI-2 — Implementation plan

The first entry point is a mobile website presenting two browsable photo-based walls and one example problem. Use a photo with a normalized coordinate space after applying its orientation. Wall, photo, hold, and problem IDs are stable within the browser visit. Each wall starts with its demo photo. A successful import adds a separate photo under the wall where the import began. Returning to the demo photo restores its example and edits. Rejected imports preserve the last usable view. Holds, corrections, and problems belong to one photo. Recognition results can update only their originating photo when the request is still current and the photo's edit revision matches the one at launch.

Host the site and any needed model assets as static files. Process photos locally. Compare a simple image-based approach with a suitable detector if a model and its assets are available under terms that fit the project. Keep only the chosen approach in the product. Make recognition the first dependency because its quality is central to the slice. Lock the evaluation image identifiers and labels separately before choosing an approach. Develop only on the demo or other development images. Score the exact browser recognition path with the frozen evaluation set after selecting the approach, with an orientation-tagged input in the verification coverage. Report fixture evidence and ask the owner to revisit the recognition target or architecture if permission-cleared inputs are unavailable or the local approach misses the proposed floor.

TASK-1 delivers the recognizer and photo fixtures. TASK-2 integrates the wall view and correction controls against that behavior. TASK-3 adds the problem interaction and wires all product checks. Stop before any change to photo handling, such as sending a user's image to a service, that requires a new owner decision.

## TASK-1 — Recognize holds on real wall photos

### Outcome

AC-2 automatic recognition. Given a photo, return selectable individual hold proposals without using preset coordinates or evaluation labels. Reach at least 80% labeled holds found and 80% valid suggestions on each of two held-out photos.

### Scope and context

Own `web/detection/`, `web/fixtures/`, and `tests/detection/`. Start with one sourcing pass through owner-supplied photos cleared for the project and published candidates with reuse terms. For the demo or development set, screen the two Tokyo gym photos below. For the holdout, source distinct wall views from a different capture or setting, starting with the single-problem photo and other suitable separately licensed or owner-cleared photos. A reviewer fixes the holdout image IDs and labels independently before detector selection. Select at least two real demo photos and at least two representative real holdout photos before detector work. If the pass leaves an unusable set, report the specific gap to the owner before proceeding. Keep evaluation labels and images under `tests/detection/` and out of the demo bundle and detector development. Record source, permissions, required attribution, and reproduction instructions for each fixture.

Photo candidates include two views of an indoor bouldering gym and a close view of an indoor problem. Screen for enough visible holds, usable composition, and permission to use the actual image or crop. [Tokyo wall photo one](https://commons.wikimedia.org/wiki/File:Climbing_wall_20211103_150339.jpg) · [Tokyo wall photo two](https://commons.wikimedia.org/wiki/File:Climbing_wall_20211103_145408.jpg) · [Indoor problem photo](https://commons.wikimedia.org/wiki/File:Holds_along_an_indoor_boulder_problem.jpg)

Published work has detected holds in indoor bouldering video. It gives us an approach to compare. The proposed browser test will establish performance on our photos. [Indoor climbing hold detection study](https://www.mdpi.com/1424-8220/24/19/6479) Include adjacent holds or a noisy background in the held-out set. Use hand-drawn regions for visible climbing holds and state how ambiguous or occluded features are treated.

Define a detector module that receives the oriented photo and returns normalized point centers. Keep the inference path local. Pin and document any runtime and model assets, their use terms, and how to reproduce the selected configuration. Return the runnable detection and scoring commands, fixture provenance, per-image counts, and the observed misses, latency, and chosen approach.

### Checks and return

Before production changes, run the benchmark on a development fixture with an empty detector and show it misses the recall target. Rerun that fixture after implementation. Score the frozen holdout once the detector and settings are selected. Use the same browser entry module for decode, orientation, preprocessing, detector, and output coordinates that the site uses. If the holdout fails, record the miss before proposing next steps, and reserve fresh holdout images if development returns to tuning. A proposed center inside a reference region counts as a match. Match proposals and regions one-to-one and count extra or duplicate proposals as false positives. Report precision and recall separately for each photo. Verify labels are available only to the scorer and a different real photo triggers detection without seeded markers. Include an empty input or invalid image path in the automated checks. Return the red and green output and any quality or device limits.

## TASK-2 — Navigate walls and correct recognized holds

### Outcome

AC-1 wall switching, zoom, and pan. AC-2 hold corrections. AC-4 readable recovery after failed or empty detection. Start with one gym and at least two named sections.

### Scope and context

After TASK-1, use its detector and fixtures. Own `web/index.html`, `web/main.js`, `web/wall/`, and `tests/wall/`. Present the wall photo as the main mobile interface. Keep markers attached to image positions through scaling, panning, and rotation of the phone. Allow the user to add, remove, and move holds. Decode and validate an import before adding the new photo to its originating wall. A completion for an inactive wall or photo leaves the active selection in place. Keep a request ID per photo and invalidate pending suggestions when the visitor edits holds on that photo. Expose active photo state and hold selection events for TASK-3.

### Checks and return

Write failing tests for coordinate mapping, return state, rejected imports, two imports on the same wall completing out of order, and a recognition result arriving after a hold edit. Rerun after integration. In a phone-sized browser, open both walls, zoom and pan, correct three different hold errors, and return to the original photo with its marks. Exercise unsupported import, supported photo with no detections, and supported photo with a deterministic detection error. Use a test-runner substitution for the last two detector results while importing through the normal site controls. Verify distinct statuses, preserved prior state after rejection, and access to manual placement for both supported-photo cases. Return test output, actual browser observations, and the integration contract.

## TASK-3 — Mark and browse a boulder problem

### Outcome

AC-3 author and reopen a named problem with exactly its member holds. Complete AC-1 and AC-4 by keeping marked problems available when switching walls and opening a pre-marked example before authoring.

### Scope and context

After TASK-2, own `web/routes/`, `tests/routes/`, and the configured test commands in `harness.toml`. Edit `web/main.js` only after TASK-2 finishes to wire the route layer. Use photo-scoped hold IDs and selection events. Tap to toggle membership and show the selected holds clearly against the other markers. Keep two problems independent when they share a hold. Preserve remaining problem members if a referenced hold is removed. Seed one example grounded in the demo photo. Keep visitor edits and problems in the current visit.

### Checks and return

Before production changes, show a failing automated case for marking, closing, and reopening a route, including two routes sharing one hold and a corrected or removed hold. Rerun to green and run all app checks through the harness. In the integrated mobile website, open the example, import a new photo, run recognition, correct markers, and mark a second problem. Switch sections and photos, return, and check membership and overlay alignment. After each supported-photo recovery case from TASK-2, place holds, name a problem, and reopen it through the normal controls. Return the red and green results, how to run the app, and remaining limitations.

## Integrated QA

Commission integrated code review and a security review of image decoding, user-supplied file limits, bundled dependencies, and photo handling. Use the running website on a phone-sized browser. Verify that the network trace for import and recognition contains only expected static asset requests and sends no photo bytes or derived image data. Start as a first-time visitor and exercise AC-1 through AC-4. Run recognition on a real photo through the normal site. Separately try unsupported import, supported-photo empty results, and supported-photo detection failure. Verify a named problem reopens after manual marking in both supported-photo recovery cases. Confirm two problems with overlapping membership stay independent and out-of-order results leave the current photo and edits intact. Confirm browser-path precision and recall against the frozen holdout. Record browser, viewport, fixture, candidate revision, and observed result for each criterion.
