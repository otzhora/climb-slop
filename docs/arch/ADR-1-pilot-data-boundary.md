# ADR-1 — Choose the first pilot data boundary

Status — Proposed

## Decision

Use browser-local storage for a short, private workflow pilot if a single device is enough. Keep the wall photo, marked problem, and session records logically separate with stable identifiers, so validation does not depend on a particular UI framework or database vendor. A hosted pilot becomes the leading option if collaboration, cross-device access, or recovery is necessary to answer the product question.

## Rationale

| Option | Benefits | Costs and consequences |
| --- | --- | --- |
| Browser-local website, with IndexedDB as a candidate | A phone can use the prototype without an account. Photos and notes stay in its browser profile. A static site is sufficient for a short private experiment. | Browser storage is best-effort by default and can fail or be evicted. Profiles and devices do not share a catalog. If real use grows beyond the experiment, a versioned export that retains IDs and photo references provides a possible migration path. [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/) |
| Hosted website with database, private photo storage, and invite access | Supports durable history, recovery, and multiple users if backup and access policies are designed and verified. Useful for a shared-wall pilot with a designated maintainer. | Adds account access, operational work, and responsibility for photos and logs. Requires decisions on permissions, image sharing and removal, and recovery before collecting real user data. |

## Validation and revisit conditions

During [WI-1](../work-items/WI-1-project-discovery/spec.md), trace a private log across a wall reset and reason through device loss. For any subsequent local pilot, verify photo import, quota errors, reload, and data loss on representative mobile browsers. If the valuable workflow turns out to be logging against someone else's catalog, choose a hosted pilot and verify permissions between two accounts before collecting real photos. Keep photo retention, private comments, and ownership explicit in either design.
