# WI-1 — Implementation plan

Build a mobile-first website with Vite and TypeScript. Design the flow for touch and test it at a narrow phone viewport. Store each saved climb with its photo blob and hold positions normalized to the displayed image bounds in IndexedDB. Store session entries keyed to the climb ID, with one entry per logged outcome. Use a real browser with a fresh profile to test storage and screen resizing. Show save errors at the entry point and update the UI as saved only after the write succeeds.

TASK-1 establishes the site and browser test runner. TASK-2 adds session logging on top of the saved-climb flow and verifies the complete loop. The handoff between tasks is a saved climb with a stable ID that can be opened from the site after a reload. After integration, QA will exercise the visible flow at phone size using a wall-photo fixture, reject an invalid import without losing existing selections, and resize after placing marks. QA will decline flash confirmation and verify that no flash appears, then close and reopen the site in the same browser profile and log another outcome from an existing climb. Record the browser and viewport in `verify.md`.

## TASK-1 — Import a photo and save a climb

### Outcome

AC-1 and AC-2. Import a photo or see a recoverable error, mark and remove holds, save a named climb with an optional grade, and reopen it with aligned marks after a resize or reload.

### Scope and context

Own `src/`, `index.html`, project package and browser-test configuration, `.gitignore`, `tests/photo-climb.spec.ts`, and `tests/fixtures/`. Wire the build check and browser tests into `harness.toml`, `docs/standards/STD-1-testing.md`, and the existing project workflow. Document how to start the website and run its checks in `README.md`. Use committed fixtures the project can redistribute. Expose a saved-climb surface and a persistence module that TASK-2 can extend. Use the root path as the website's normal entry point.

### Checks and return

Set up the test runner and minimal page. Before adding photo and climb behavior, run the browser tests for importing valid JPEG, PNG, and WebP photos, preserving a draft after a failed import, removing a mark, and reopening a saved climb at another viewport size. Expect failures at the missing import/save behavior. Rerun the same tests after implementation and check that a complete photo, selected coordinates, and grade survive. Return the red and green results, exact run commands, and the saved-climb ID and persistence interface for TASK-2.

## TASK-2 — Log saved climbs in a session

### Outcome

AC-3 and AC-4. Log a stored climb with an attempt, send, or confirmed flash and optional comment. After a reload, see those entries and reuse the saved climb without importing a photo again.

### Scope and context

Start after TASK-1. Own the session UI and data operations in `src/` and `tests/session.spec.ts`. Use the saved climb ID from TASK-1 and keep the photo workflow intact. Store a flash as one entry with the flash outcome. Check for prior outcomes and write a new entry in the same storage transaction to keep the flash rule consistent across tabs.

### Checks and return

Before session edits, run a browser test that creates two climbs and logs an attempt and send on one. On the other, decline first-attempt confirmation and assert that zero flash entries were written, then confirm a flash. Check that a later flash is rejected on a climb with prior activity. Refresh to verify comments and outcomes, then close the tab and open the site again in the same browser profile. Reopen a saved climb and log another outcome without importing a photo or marking holds. Expect failure at the missing logging controls. Rerun that test and TASK-1's browser tests after implementation. Return red and green evidence, the results of the full checks, and any persistence decisions that affect subsequent session-history work.
