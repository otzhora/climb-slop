# Climb Slop discovery outline

This is a working hypothesis for [WI-1](../work-items/WI-1-project-discovery/spec.md), grounded in public product and browser documentation. Gym-floor behavior, retention, and willingness to pay still need evidence.

## Who would use it and why

Start with a regular indoor boulderer at a commercial gym who wants to remember the actual climbs they tried and whose wall lacks a usable digital catalog. The job is to record a climb during or just after a session, recognize it later, and recall what made it hard. A name, a gym grade, and an optional wall-angle or movement note can help even when hold marking is impractical. Gym setters and operators are potential partners for a shared catalog. They have a different job: keeping each new set current without adding significant work to reset day.

| Alternative | What it already solves | What we would need to learn |
| --- | --- | --- |
| Phone notes, photos, or occasional videos | Familiar capture with no gym setup. A photo gives visual context and a video preserves movement. | Does connecting a photo, a specific problem, and session history save enough effort to replace that habit? |
| KAYA | Attempts, sends, comments, gym maps and session logs. Its gym product offers climb characteristics and routesetting tools. | Can we help where climbers lack a useful catalog or can’t reliably find the specific problem? [Logging guide](https://kayaclimb.com/support-articles/logging-your-climbs-on-kaya) · [Gym tools](https://kayaclimb.com/forgyms) |
| Stōkt | Photo-based wall setup, automatic hold mapping with manual correction, and logging on digitized walls. | Is quick capture of existing commercial-gym problems on frequently reset walls a workflow people would use enough to justify a dedicated tool? [Wall setup](https://www.getstokt.com/add-your-wall) · [Features](https://www.getstokt.com/features) |

The candidate entry point is individual use at one gym, where an invite link can reach a small group and a private log is useful before anyone else contributes. If people return and ask to reuse each other's climbs, try a one-wall pilot with a designated maintainer. Staff tooling could eventually be a paid product if staff can name a measurable benefit and someone with budget wants it. Repeat use, staff ownership, and payment are three separate questions.

## What to test

| Moment | Photo first | Quick log first |
| --- | --- | --- |
| Unmapped climb | Photograph a wall section, mark the holds, save the climb, and log an outcome. | Record the outcome with a short label, gym grade, or wall section. Add the photo and hold selection now or later. |
| Return to the same wall | Reopen the saved photo or an existing problem and log another outcome. Reuse the photo for another problem on that section. | Reopen a recent problem and log another outcome. Use a photo when one exists or when the label is ambiguous. |
| After a reset | Open the same session entry and its old photo or hold selection. New problems have new identities. | Open the same session entry with its original label and any photo added before the reset. |

**Working recommendation.** Put repeat logging first. Let a climber log a problem quickly and try manual marks on a reusable photo when exact recognition matters. Compare that flow with photo-first. If deferred marking rarely happens and unlabeled records are hard to recognize, require stronger identification up front. If people consistently choose photo-first and can complete it during a session, make that the default. A marked problem with the wrong holds provides poor evidence of value even if it was quick to create.

The first eventual test needs a way to identify a problem, record an attempt or send, reopen it, and see earlier activity. Keep an explicitly reported flash as a first-attempt send and avoid inferring it from missing history. Capture gym grade as labeled, with wall angle and movement context optional. Treat session insights, computer vision, shared maps, and gym administration as follow-ons that need their own signals.

## How it could work

```mermaid
flowchart LR
    Phone["Mobile website"] --> Log["Private session log"]
    Phone --> Photo["Wall photo and hold editor"]
    Photo --> Climb["Problem and revision"]
    Climb --> Log
    Suggest["Future hold suggestions"] -.-> Photo
    Catalog["Future shared gym catalog"] -.-> Climb
```

- **Wall and photo.** A gym has wall sections. A wall section can have multiple dated photographs and setting periods. Several problems can reference one photo. Store hold points in image coordinates for an orientation-corrected source so screen resizing leaves their positions intact. A new angle has its own image and annotations until we can reliably map views together.
- **Problem and revision.** Give each problem a stable identity for the life of the set and a revision for what was shown at log time. A grade correction can update the current display while preserving the logged revision. A materially changed line gets a new identity and retires the affected old problem. A partial reset leaves unaffected problems discoverable. Logs keep their reference to the old revision and its visual context while the source image is retained. Design explicit redaction and removal behavior before publishing images.
- **Session and visibility.** A climber owns their session entries and comments. A shared catalog would publish wall and problem data under a designated contributor or gym role. Looking at a catalog problem on another phone should expose the route, while each climber's outcomes and comments stay private by default.
- **Storage.** A browser-local pilot can hold photos and logs on one test device. A hosted alternative could couple a small database and private photo storage with account or invite access. It earns its cost if the pilot needs recovery, cross-device access, or multiple contributors. Browser storage can be limited or evicted, so it is suitable for a short experiment with an honest durability promise. [ADR-1](../arch/ADR-1-pilot-data-boundary.md) · [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)
- **Hold suggestions.** Later, computer vision can propose holds against a particular photo and color can suggest groups where that convention fits. User-confirmed selections define the problem. Evaluate proposals by correction time and correct identification on chalked, shadowed, or mixed-color holds. Try better framing or one shared photo per section if those changes save more time.

## Evidence that would change the plan

| Question | Smallest useful check | How it changes the decision |
| --- | --- | --- |
| Will climbers use it between attempts? | In a future pilot with about five willing regulars over two sessions, time a first log and repeat log for both flows on comparable problems. Vary which flow each climber tries first. Count wrong matches, abandoned logs, and repeat use without prompting. Use their usual method as the baseline. | Take each participant's median repeat-log time. Aim for a median across participants of 10 seconds or less and at least three of five returning in session two. If camera or annotation time causes abandonment, try quick logging or pre-seed a wall. Revisit detection once we know how much of that time goes into choosing holds. |
| Is photo detail worth keeping? | Show the history later and ask each person to match entries to their wall or recall what they were working on. Compare marked, unmarked, and label-only entries. | Keep precise hold selection in the main flow only if it consistently helps recognition or is repeatedly chosen without prompting. |
| Can anyone keep a shared wall useful? | Ask a willing staff member or regular to walk through one reset using approved sample photos. Map who captures photos, retires climbs, and resolves disputes. | Pilot sharing when one person can own updates and the work fits an actual reset. Prefer a private notebook if ownership is unclear. |
| Would vision help? | Compare manual and assisted marking on the same varied wall photos and verify selections against a human reference. | Invest only if corrected selections are at least as accurate and take less time. |

The next decision is which workflow earns a small mobile-web pilot and whether the pilot needs a pre-seeded wall. The proposed thresholds are learning targets for that pilot. Market demand remains open.
