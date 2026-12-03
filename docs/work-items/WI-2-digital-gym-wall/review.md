# WI-2 — Review

- [x] Review passed

## Controlled-crop prototype

Candidate content SHA-256 — `f560de3b04bbe3fc4fcdeefe9664af68983eebe13c22f876dd9ee98e9b784645`
Code reviewer — wall_prototype_review
Security reviewer — wall_prototype_security

The code reviewer passed the owner-approved starter scope. Independently checked the normal entry, navigation, preview and original source retention, hold corrections, route membership, stale results, and tests. Ran 7 unit tests. A Chromium worker run produced 84 and 93 candidate holds from the source crops and 140 after alignment. Duplicate detections at three sampled positions merged. Two nearby distinct detections retained separate marks.

Security review passed the localhost prototype after the import dialog serialized native image decoding and kept the gate active across resets. The normal photo and pair workflow made only body-free local GETs. The test server left repository records, tests, and Git metadata outside its serving root. The reviewer observed declared image bound checks, a bounded worker queue, retained display state after cancellation, and object URL cleanup on a rejected import and discarded preview.

The scope is the local controlled-crop release. Separate camera geometry, held-out recognition scores, a real corner pair, and Android acceptance are pending. The security review recorded remaining visit-wide retention and animated PNG resource limits as nonblocking for this prototype.
