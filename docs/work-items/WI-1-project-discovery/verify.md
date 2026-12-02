# WI-1 — Verification

## QA

- [x] QA passed

QA actor — discovery_qa, qa-engineer, run `wi1-discovery-qa-20261203`
Environment — Windows 11 10.0.26300, PowerShell, Python 3.14.6, Git base `62e7abc3150b4a7f60af07dd992fa4cc8ed3f640`
Candidate SHA-256 — `699ea06ca2d4ef52b584c48a47b56a3af6925b1f7ef9987d42d837c24f5ba2b6`

- AC-1 — Entered through RM-8 in the roadmap. Verified the returning climber, their memory, notes, photos and video alternatives, and the switching test of comparable effort with more reliable recognition. Traced KAYA and Stōkt capabilities to their official sources. Demand, willingness to pay, and maintainer adoption remain open.
- AC-2 — Walked the blue V4 from first attempt to a send in recents and a same-label replacement. Photo-first required a photo and six marks before its initial log. Quick-log-first saved the immediate result with a photo still optional. The green V3 reused the image with its own marks. The reset preserved the dated result and gave the replacement a separate history.
- AC-3 — Traced A1 through deferred photo attachment, a grade correction, partial reset, image withdrawal, and a second-device catalog read. A1 kept B1 revision 1, V4, time and result while B2 replaced B1 and G1 stayed active. In the model, an aborted attachment preserved the text result, a cleared profile opened empty, and the second account could log on the published problem while its private note and A1 stayed account-owned. The ADR proposes same-profile IndexedDB and records conditions for hosted recovery or sharing and confirmation of future hold suggestions.
- AC-4 — In a five-person fixture, two saves from one unprompted participant counted once. Three distinct unprompted users reached the continuation target. Removing one save lowered it to 2 of 5 and triggered a pivot. In assigned tasks, 4 of 5 unaided completions for each flow, a photo-first repeat median of 10 seconds, and recognition of 5 of 5 versus 4 of 5 quick-log and 3 of 5 baseline favored photo-first. A median of 11 seconds, fewer unaided completions, or a wrong hold producing a recognition tie blocked the switch. RM-1 asks the owner to authorize the private pilot and accept its same-phone and storage-loss boundary.

QA recomputed the reviewed digest, resolved all 17 cross-document relative links and anchors, and passed `git diff --check`. The scenarios exercised the documented behavior. Field trials and browser-runtime results remain pending.

## Final verification

- [x] Verification passed

Lead — lead-developer, run `wi1-discovery-lead-20261203`
Candidate SHA-256 — `699ea06ca2d4ef52b584c48a47b56a3af6925b1f7ef9987d42d837c24f5ba2b6`

Recomputed the delivery content SHA-256 over the UTF-8 manifest of the raw-byte file SHA-256 values in `docs/idea/discovery.md`, `docs/arch/ADR-1-pilot-data-boundary.md`, `docs/idea/roadmap.md` order. Each manifest line is the path, one space, and its lowercase digest. Lines use LF with no final LF. The result matched both independent verdicts.

- `python tools/harness.py check` passed.
- `python tools/harness.py check --base HEAD` passed.
- `git diff --check` passed.
- `python tools/harness.py test --full` passed all 13 tests with Windows Git Bash available.
