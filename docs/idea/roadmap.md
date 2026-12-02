# Product roadmap

## Direction

Start with a climber using a phone between attempts. The first milestone is a complete loop from a wall photo to a saved climb and a visible session entry. Try it on real gym photos and observe how much effort it takes to create a climb and how quickly a climber can log it again. This gives us a baseline for deciding where computer vision would save time.

## Scope

The first release is a mobile-first website. The initial proposal is to keep data in one browser profile and let climbers mark holds manually. It assumes a climber can take a usable wall photo and has enough time to mark one climb. The roadmap follows the product direction in [INT-1](intents/INT-1-digitized-bouldering-gym.md) and the first-release format in [INT-2](intents/INT-2-mobile-first-website.md). The implementation plan is awaiting owner approval.

## Now

- **RM-1 — Log one climb from a wall photo.** Import a photo, mark and correct the climb's holds, save it with a gym grade if known, and record an attempt, send, or flash with an optional comment. Reload and find the same photo, marks, climb, and session entries. [WI-1](../work-items/WI-1-photo-to-session/spec.md)
- **RM-2 — Keep a session history.** After RM-1, let a climber finish a session and start another, then revisit both with each climb's outcomes and comments intact. Show the distinction between an attempt, a send, and a flash in the history.
- **RM-3 — Add climb context.** After RM-2, let a climber tag a saved climb with wall angle and movement characteristics. Filter session history to see, for example, progress on overhangs separately from slabs at the same grade.

## Next

- **RM-4 — Suggest holds from a wall photo.** Use the photo and selection workflow from RM-1. On a representative set of gym photos, measure missed holds, extra marks, and time to a corrected climb against manual marking. Keep editing available wherever the detector makes mistakes.
- **RM-5 — Suggest climbs by color.** Build on RM-4 where a gym's setting conventions support it. Test whether suggested groups reduce correction time on clean, chalked, and mixed-color walls. Let climbers adjust a group and save it as a normal climb.
- **RM-6 — Share one gym's walls and climbs.** Build on saved climb identity and session history from RM-1 and RM-2. Pilot with one gym or climbing group. One contributor can publish a climb and a second climber can log it from their own device. When a wall is reset, the older climbs remain available in historical logs.

## Later

- **RM-7 — Expand gym management.** Revisit staff publishing controls, contributor corrections, and multi-gym discovery after the pilot shows who actually keeps the wall maps current and how often they change.
