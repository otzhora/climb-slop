# WI-2 — Implementation plan

Build the wall-first experience described in [the specification](spec.md). [ADR-2](../../arch/ADR-2-browser-wall-processing.md) describes the browser worker, detector, panorama registration, and data identity. Use a static host for the application and pinned dependencies. TASK-5 supplies the local serving and browser test runner first. TASK-1 supplies inputs, the shared worker, and recognition. TASK-4 adds registration. TASK-2 integrates both in the viewer. TASK-3 completes route selection and integrated checks.

The first browser baseline uses ONNX Runtime Web on single-threaded WebAssembly for a suitable compact hold detector and OpenCV.js for registration. The chosen detector must pass the frozen browser benchmark before the team builds the downstream experience around it. If the detector or stitcher fails its quality floor, representative captures cannot be cleared, or the mobile browser cannot keep navigation usable, report the evidence for an owner decision before changing scope or moving photo processing off-device.

## TASK-5 — Set up the browser test harness

### Outcome

Provide the executable browser test and serving prerequisites for AC-2 and AC-5. Serve the prototype and worker modules from one local static origin.

### Scope and context

Own `package.json`, `package-lock.json`, `playwright.config.*`, `tests/browser/`, and the initial shell in `web/index.html`. Pin Playwright and its browser with a reproducible install command, and use the Python standard library static server bound to localhost. Provide an initial browser smoke test. Later workers put tests under their owned paths and reuse the same runner. Leave the product viewer and the shared processing worker to their downstream owners.

### Checks and return

Run a failing test for loading the demo shell and a same-origin test worker. Rerun after adding the local bootstrap and record the response and round-trip. Return commands for dependency installation, local serving, and browser tests, plus the browser resolution and any unavailable dependency.

## TASK-1 — Detect holds in the browser

### Outcome

AC-2 automatic recognition. Process a real photo in the browser and return selectable individual hold proposals. Reach at least 80% precision and 80% recall on each of two independently labeled held-out photos.

### Scope and context

After TASK-5, own `web/detection/`, `web/processing/`, `web/fixtures/`, and `tests/detection/`. Define the worker message contract for decode, recognition, progress, errors, and cancellation. Stamp all jobs and results with a job ID and immutable source ID, and include the caller's edit revision when results change an editable view. Decode JPEG and PNG with the size and orientation rules in ADR-2. Return oriented source dimensions and candidate center, bounds, and score in normalized capture coordinates. Establish a measurable working image budget. Run one heavy processing operation at a time with a bounded queue. Cancel superseded jobs or ignore their results and release their work before starting the next heavy operation. Return the worker setup and detector contract to TASK-4 and TASK-2.

Start with one sourcing pass through permission-cleared owner photos and published files with reuse terms. Clear a real demo pair of one face plus another named wall from the same gym, a development pair, an independent real same-face acceptance pair with a shared hold, a close distinct neighbor and unique holds on each side, and separate nonoverlap and overlapping corner pairs for QA. Single-photo detector holdouts and panorama evaluation inputs may share the reserved acceptance set if both meet their fixture criteria. Published links are leads for sourcing, and their terms and compositions must be checked against these slots. Freeze independent labels and the evaluation split before choosing or tuning the detector and stitcher. Keep held-out files and labels out of the demo and development. If the sourcing pass leaves a gap, record it for the owner before starting algorithm work. Record provenance, attribution, and reproduction instructions in the fixture manifest. [Tokyo wall photo one](https://commons.wikimedia.org/wiki/File:Climbing_wall_20211103_150339.jpg) · [Tokyo wall photo two](https://commons.wikimedia.org/wiki/File:Climbing_wall_20211103_145408.jpg) · [Indoor problem photo](https://commons.wikimedia.org/wiki/File:Holds_along_an_indoor_boulder_problem.jpg)

Compare a simple image-based baseline with a compact hold-specific object detector. Verify checkpoint availability, permitted use, supported ONNX operators, and processing on the browser baseline. Run inference in the worker, keeping the selected checkpoint's input shape and normalization. When whole-photo resizing makes small holds hard to see, try overlapping tiles on development photos and map outputs back before suppressing duplicates. Pin the selected settings, bytes and dependency versions. Use training images cleared for the project if checkpoint adaptation is needed. Keep visitor uploads in the browser. Use Android Chrome on an available midrange handset as the physical reference. Record its model, browser, and memory at kickoff. Use the Playwright Chromium profile at 390 × 844 with 4× CPU slowdown as the repeatable development reference. If there is no physical reference available, bring the lab-only evidence and the mobile verification gap to the owner before integration.

### Checks and return

Before production changes, run the scoring test on a development fixture against an empty detector and capture the recall failure. Rerun to green. Separately test orientation and coordinate mapping, header rejection, and overlapping tile duplicates. Score the frozen holdout with the production browser decode and detector modules. Count at most one predicted center per labeled region, match one-to-one, and count unmatched or duplicate suggestions as false positives. Mark how occluded or ambiguous holds are treated before scoring. Return the commands, browser and device, per-photo counts, example misses, cold and warm processing times, evidence of the exact model and asset terms, and any quality blocker. Use new acceptance fixtures if further development tunes against a failed holdout.

## TASK-4 — Align and compose two photos of one wall face

### Outcome

AC-5 panorama geometry. Assemble a permission-cleared real pair of one wall face, project detections from both captures, propose a single hold for confident overlap matches, and return linked panels when alignment fails. Match every independently labeled landmark within 1% of the shorter final panorama edge on a held-out pair with at least four spatially spread landmarks.

### Scope and context

After TASK-1, own `web/stitching/` and `tests/stitching/`. Extend the shared worker's dispatcher in `web/processing/` only after TASK-1 finishes. Consume two ordered immutable source IDs, working images, and detection outputs. Use the pinned OpenCV.js build to extract ORB features, match descriptors, estimate the homography with RANSAC, and warp the second photo to the first. Require support and small residuals across the projected overlap. Check that inliers and residuals are acceptable in more than one part of the overlap so one good patch cannot validate an entire seam. Check geometry and output bounds before allocating the canvas. Freeze thresholds on development inputs. For each source, compose the oriented normalized-to-working-pixel scale, homography to the first photo, translation of the common bounding box into canvas coordinates, and the final uniform output scale. Use the resulting transform for warp, landmarks, and hold coordinates. Return a preview, its transforms and bounded composite, or a reason and ordered separate panels. A preview always leaves the explicit linked-panel option available. Bind an overlap match only when it is mutual, unambiguous, and compatible in projected size. Preserve ambiguous neighboring candidates for manual editing.

### Checks and return

Before production changes, run failing tests for a known transform, a rejected insufficient-overlap or degenerate pair, and one shared hold alongside a separate nearby hold. Rerun to green. Then use the exact registration path on the reserved real pair. Project both source coordinates of every frozen landmark and measure their disagreement in final composite pixels. Require every landmark to meet the threshold. Check a real unrelated pair for rejection and a separate real overlapping corner pair for the partial-fit hazard. A corner with a candidate transform still needs a preview, and the linked-panel choice remains available. Verify the overlap hold, nearby distinct hold, and projected bounds. On the recorded reference handset, use three warm runs and require a median of at most 20 seconds for the demo-sized pair from decode through proposal. Check that a wall switch or pan visibly responds within 250 ms while processing, and track a provisional peak of 128 MiB for owned pixel, tensor, and panorama buffers. Report cold asset load and any native allocations outside that counter separately. Return the real results, fixture references, transform and panorama metadata contract, and any quality blocker. Evaluate the untouched alignment and detector outputs before manual edits.

## TASK-2 — Navigate walls and correct recognized holds

### Outcome

AC-1 wall switching, pan, and zoom. AC-2 hold corrections. AC-4 recovery and race handling. AC-5 capture-pair import, panorama viewing, and linked panels.

### Scope and context

After TASK-1 and TASK-4, own `web/index.html`, `web/main.js`, `web/wall/`, and `tests/wall/`. Render photo, panorama, and hold markers from one shared view transform. Seed a panorama and a second named wall section from the demo inputs. Provide normal single-photo import and ordered pair import with separate stitch and link choices. Explain the left-to-right overlap needed for stitching. Validate the photo or both sources before replacing the displayed view. Once a photo decodes, it can be manually edited while detection runs. If the worker cannot start, keep native browser decoding and manual placement for valid bounded photos. Registration runs on the photos and can proceed if a detector returns empty or fails. On registration failure or worker exhaustion, keep both valid photos open as linked panels and explain the outcome. An accepted preview opens a new editable panorama. Keep navigation responsive. Save the originating wall, photo IDs, current view generation, and edit revisions with each request. Apply recognition and stitch results only while their own state is still current. Expose view IDs, hold IDs, and selection events to TASK-3.

### Checks and return

Before production UI changes, run failing checks for coordinate mapping, invalid import, and late recognition and late stitching separately after switching wall or photo, editing a hold, or changing draft membership. Rerun to green. In the browser, import a real single photo, add one hold, move one, remove one, and verify all corrections after switching walls and returning. Then import and accept a real overlapping pair, inspect a rejected nonoverlap pair, open an overlapping corner in linked-panel mode, and return to the edited panorama. Exercise unsupported input, empty detection, deterministic detection failure, and deterministic registration failure via normal controls. Use the test runner for injected failure and empty outcomes. Verify distinct statuses, manual placement on both supported photo outcomes, and preservation of the original view after a rejected input. Return the observed browser interaction and the integration contract.

## TASK-3 — Mark a problem across the panorama

### Outcome

AC-3 named problems with exact hold membership. Complete AC-4 recovery through authoring, and AC-5 a problem that spans the photo join.

### Scope and context

After TASK-2, own `web/routes/`, `tests/routes/`, and app test commands in `harness.toml`. Edit `web/main.js` only after TASK-2 finishes. Use view-scoped hold IDs. Highlight the selected holds while keeping other holds recognizable. Seed a marked problem on the demo panorama. Two routes can share one hold. A new panorama view does not rewrite routes belonging to other views. Removing one hold preserves the remaining route members.

### Checks and return

Before production changes, run failing checks for reopening a named route, two routes sharing one hold, a moved or removed hold, and retaining a route after a rebuild creates a new view. Rerun to green. Through the running site, move the merged overlap hold and verify its distinct neighbor remains intact. Open the example and mark a problem with holds from the left-only and right-only parts of a stitched view. Change walls, return, reopen it, and inspect highlights while crossing the join. After each supported-photo recovery case from TASK-2, place holds manually, name a problem, and reopen it. Return the red and green results, actual browser observations, and commands to run the app.

## Integrated QA

Commission code review and security review of image decoding, worker limits, imported photo handling, pinned assets, and network behavior. Test the normal website on a phone-size browser. Load static assets, open both demo walls, import the reserved real pair, and check the panorama, seam behavior, and route across the join. Verify both nonoverlap fallback and linked-panel corner mode. Inject registration failure and confirm both source photos remain manually usable. Run the single-photo success and correction case and separate unsupported, empty, and failed cases. Include late recognition and late stitching after switching views and editing draft problem membership. Verify the network trace during import and processing contains no photo bytes, metadata, tensors, or derived photo data. Record browser and device, exact fixture, recognition and alignment scores, canvas and worker budgets, responsive navigation, and actual outcome per criterion.
