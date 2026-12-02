# WI-1 — Save a climb from a wall photo and log it

Intent — [INT-1](../../idea/intents/INT-1-digitized-bouldering-gym.md)

First-release format — [INT-2](../../idea/intents/INT-2-mobile-first-website.md)

## Scope and assumptions

A climber can use the mobile-first website to turn a wall photo into a reusable climb and log it in one ongoing session. Assume a single browser profile, local storage, manual hold selection, and a gym-specific grade entered as text. This item covers photo import, saved climbs, and an ongoing session. Session history, hold detection, and shared gym records are later roadmap items.

## Acceptance criteria

- AC-1 — On a phone-sized screen, import a JPEG, PNG, or WebP wall photo from the device and see the complete photo. If a file cannot be decoded, show an error and keep the current photo and hold selection available.
- AC-2 — Tap to mark holds and remove an incorrect mark before saving. Save at least one selected hold as a named climb with an optional gym grade. Reopen the climb and see its marks on the same points of the photo, including after rotating or resizing the screen.
- AC-3 — From a saved climb, log an attempt, send, or flash with an optional comment and immediately see the climb and outcome in the ongoing session. A flash is a send on the first-ever attempt and requires the climber to confirm that fact. A prior logged outcome for that climb rules out a later flash in this session.
- AC-4 — After refreshing or reopening the site in the same browser profile, the saved climb, photo, hold marks, and session outcomes remain available. Opening a climb to log it again requires no new photo or hold selection.
