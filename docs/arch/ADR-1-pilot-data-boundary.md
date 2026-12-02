# ADR-1 — Choose the first pilot data boundary

Status — Proposed

## Context and decision

[WI-1](../work-items/WI-1-project-discovery/spec.md), AC-3 and TASK-2, asks how the private mobile-web log can grow into a shared wall catalog. The immediate test is whether a regular can log a result between climbs and identify the same problem on the next visit. The [discovery walkthrough](../idea/discovery.md#what-to-test) recommends quick logging with an optional reusable photo.

Start with a static mobile website and one browser-local IndexedDB database per site origin on the test phone. Use separate records for photos, problems and revisions, and log entries. The participant controls the local photos and logs. The site serves the app and keeps participant content in the browser profile. This boundary is suitable if the pilot can use the same phone and browser profile for both sessions and participants can accept losing the test history. The product owner decides whether to accept this boundary and any later expansion to hosted data.

## Alternatives

| Option | Ownership and operational cost | Failure, recovery, and reversal |
| --- | --- | --- |
| Browser-local website | The participant controls their notebook and photos through the site's browser profile. A static deployment is sufficient for the workflow experiment. | Browser storage may hit its quota or be cleared. If a photo save fails, preserve the committed text log and offer a retry. Cleared site data or a lost phone can cost the entire notebook. Recovery depends on a separately created export if one is offered. Stable record IDs permit migration if the pilot later needs hosting. |
| Hosted website with a database, private image storage, and invite access | Accounts own private logs and photos. A gym or designated contributor controls the catalog. The operator must run access controls, media removal, backups, and restore tests. | Accounts can read across devices. Recovery depends on usable backups and tested restore. If hosting ends after people have entrusted their history to it, give each account an export and validate an import before removing access. Catalog permissions and shared membership require separate handling during that transition. |

Browser-local storage starts in best-effort mode. A granted persistence request can protect it against the browser's automatic clearing policies. WebKit documents quota failures and circumstances where it may evict best-effort site data. A persistence grant lives on the device and the pilot still needs a clear loss expectation. [WHATWG Storage Standard](https://storage.spec.whatwg.org/) · [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)

## Data and access boundary

- A **wall section** identifies the gym and location. A **photo** has an ID, owner, capture date when available, and an orientation-corrected source image. Each **problem revision** can reference that image and its own list of manually confirmed hold positions normalized to the source dimensions. Photo reuse and each problem's annotations are independent. Vision proposals may prefill the editor. When a hold is ambiguous, keep the distinguishing label and let the climber confirm the mark when they can identify it.
- A **problem** has a stable ID, an active or retired state, and a current revision. A **revision** captures the label, grade, and optional image and marks. Correcting grade, a mistaken mark, or a title updates the current revision for the same physical line. A real change to the line retires the affected problem and creates a replacement with a different ID. A dated photo can survive the setting that produced it, so a section reset must act on explicit problem IDs.
- A **log entry** records the climber, result, time, private note if entered, exact problem and revision IDs, and label and grade at log time. History can show a later photo alongside that original snapshot after the climber confirms it depicts the same physical line. If an attached image is removed or access is withdrawn, show “Photo unavailable” and retain the saved label, grade, time, and result. Other problems referencing the removed image lose their visual context too. Image removal leaves the affected references resolvable and never transfers a log to a replacement line.
- **Local writes.** Commit the first label-only problem, revision, and log together. Attach an optional photo and its references in a subsequent transaction. Confirm each save only after its transaction completes. If a write aborts, keep the previously saved state and allow the participant to retry the failed step. [W3C Indexed Database API](https://w3c.github.io/IndexedDB/#transaction-lifecycle)
- **Hosted boundary if approved.** The server authorizes catalog reads for invited climbers and writes for the designated maintainer. Publish an approved set of problem fields and photos with the photo owner's permission. The catalog can share problem and revision IDs with a log while returning only the approved catalog fields. The server authorizes private log reads and writes for the owning account. Restrict image reads to the same authorized audience as their record. Withdrawing a photo removes its served bytes and the shared association with the image. Set retention for historical media and backups before collecting participant uploads.

## Documentation walkthrough

Use one blue problem, one green problem, and one shared photo. The IDs below illustrate joins in the proposed model. The hosted rows assume the catalog and its read rules have been enabled for a later pilot.

| Moment | Current view | History for the original blue attempt |
| --- | --- | --- |
| First log and optional attachment | Blue B1 revision 1 is “Blue V4, left lip.” A1 records an attempt. Later, confirming the six blue holds on photo P1 makes B1 revision 2 current. Green G1 uses P1 with its own five holds. | A1 resolves to B1 revision 1, V4, and the original attempt time. It can display P1 as visual context added later because the climber confirmed P1 depicts B1. |
| Grade correction and optional publication | The gym corrects the grade to V5. B1 revision 3 is current with the same line and marks. An invited climber could read the approved B1 revision 3 fields and allowed photo from their phone. | A1 still resolves to B1 revision 1 and V4. Its photo context stays explicitly dated as a later addition. The catalog response contains no A1 record or private note. |
| Partial reset changes a hold | The setter moves a hold and assigns the resulting line V4, using the same “Blue V4, left lip” label. B2 revision 1 becomes current for the replacement. B1 becomes retired. G1 stays active. | A1 still resolves to B1 revision 1 and can show the old photo P1, if retained. A saved B1 reference resolves to the retired problem, subject to access, while the current list shows B2. |
| Second device reads the replacement | An invited second climber reads published B2 revision 1 and creates their own log with a private note. The current list shows the shared blue B2 and green G1. | A1 remains attached to retired B1 for its owner. The second climber sees only their own log through their account, even when both accounts can read the published catalog. |
| Photo P1 is withdrawn | B2 and G1 remain active. Wherever G1 referenced P1, show the photo as unavailable. | History resolves A1 to B1 revision 1 and shows the original label, V4, and attempted result. The later photo context is unavailable. |
| Local pilot storage is lost | If site data is cleared or the phone is lost, a fresh profile starts with an empty notebook. | A1 can be recovered only if the climber made a separate export and can import it. A separately hosted catalog serves its own records. |

## Revisit and migration

First verify reload on the intended mobile browsers, label-only logging, later photo attachment, quota or transaction failure, and intentionally cleared test-site data. The successful log should survive a failed attachment. Cleared storage should open to an empty notebook. The source checks and walkthrough above establish the proposed behavior on paper. Browser, device-loss, and account-access tests belong to a build.

Move the notebook to account-backed storage if repeat use requires a second device or recovery from device loss. Move catalog records to hosting if the value depends on logging against another person's published problems and a maintainer can keep one wall current through a reset. Before either change, confirm what data participants accept uploading and exercise access between two accounts, photo withdrawal, and backup restore as applicable.

If existing pilot records are worth keeping, test a versioned private export and import against the same walkthrough. Carry stable IDs, revision references, log snapshots, and included images into the destination account. Validate missing image handling and retrying the same import without duplicate logs before moving participant history. Require a separate publication decision for any imported record or photo. A pilot whose participants can discard their history can start the next experiment with fresh data.
