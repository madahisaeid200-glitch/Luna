# LUNA Browser Backup & Restore Specification

> Status: EXPORT IMPLEMENTED IN REVIEW; NON-DESTRUCTIVE RESTORE PREVIEW IMPLEMENTED — real-browser download and populated-data verification are still pending. No import or restore writes are enabled.

## 1. Goals

- Preserve episode records, character profiles, and generated image assets.
- Move a project snapshot between browser profiles/devices.
- Prevent accidental overwrite or partial restore.
- Make backups inspectable and versioned.
- Never export private access tokens or other secrets.

Non-goal: this is not cloud synchronization. Import/export is a manual portability and recovery mechanism.

## 2. Backup format

Suggested filename: `luna-backup-YYYY-MM-DD-HHmmss.json`

Top-level structure:

```json
{
  "format": "luna-browser-backup",
  "schemaVersion": 1,
  "app": "LUNA Studio",
  "createdAt": "ISO-8601 timestamp",
  "source": {
    "origin": "https://madahisaeid200-glitch.github.io",
    "appVersion": "if available"
  },
  "included": {
    "characterProfile": true,
    "episodes": true,
    "images": true,
    "diagnostics": false,
    "workerEndpoint": false
  },
  "data": {
    "characterProfile": {},
    "episodes": [],
    "images": []
  },
  "integrity": {
    "algorithm": "SHA-256",
    "payloadDigest": "digest of canonicalized data payload"
  }
}
```

The example is illustrative, not a final API contract. The current exporter computes the digest over `data` only, encoded as UTF-8 after canonicalization. Canonicalization recursively sorts object keys lexicographically, preserves array order, and serializes primitive values with `JSON.stringify`; nested objects and arrays are canonicalized recursively. Image metadata is first normalized through a JSON stringify/parse round trip. The resulting hexadecimal SHA-256 digest is stored in `integrity.payloadDigest`. This describes the implemented algorithm; independent recomputation from a downloaded file and cross-browser test vectors remain pending. If Web Crypto is unavailable, backup creation must fail clearly rather than silently omit integrity validation.

## 3. Export rules

- Character profile: include only the recognized fields (`lunaName`, `lunaLook`, `lunaPersonality`, `leoName`, `leoLook`, `leoPersonality`, `style`).
- Episodes: include the full array, preserving IDs, both language titles, and both story arrays. Validate shape and reject malformed entries instead of silently dropping them.
- Images: export every record from IndexedDB database `luna-image-library`, store `images`; preserve image data, metadata, creation time, and original ID as a source ID. On restore, use newly assigned database IDs if collisions are possible and maintain an explicit source-to-restored ID map.
- Diagnostics: optional, off by default. Explain that logs are bounded and incomplete.
- Worker endpoint: optional, off by default. It is configuration, not a credential.
- Token: never export `lunaAccessToken`, sessionStorage, authorization headers, cookies, or secrets.
- Include counts and byte estimates before download; warn that image payloads can make the JSON file large.

## 4. Restore flow — two-phase and non-destructive

### Phase A: inspect, validate, preview
1. User selects a backup file.
2. Parse with strict size limits and schema-version checks.
3. Verify format marker, required fields, data types, image payload types, and digest.
4. Show a preview: episode count, profile presence, image count, approximate size, source timestamp.
5. Show conflicts: duplicate episode IDs, current records that would be replaced, image ID collisions.
6. Offer only explicit modes: **Merge safely** or **Replace after backup**. Never auto-replace.

### Phase B: commit safely
1. Create a complete pre-restore snapshot of the current profile, episodes, and IndexedDB images.
2. Verify the snapshot can be read back before changing live data.
3. Write imported data in a controlled transaction. Use a single IndexedDB transaction for image-store changes.
4. Validate resulting records and image readability.
5. If any step fails, restore the pre-restore snapshot or leave original data untouched. Never report success after a partial write.
6. Display final counts and a clear result; retain the pre-restore snapshot until the user explicitly removes it.

## 5. Conflict policy

- Profile: never merge fields silently. Present current vs imported profile and ask user to choose.
- Episodes: preserve records with distinct stable IDs. If IDs collide, do not overwrite; generate new IDs only after recording the mapping and showing the conflict.
- Images: preserve imported image records as new records by default; do not overwrite existing image IDs.
- Replace mode: requires a separate explicit confirmation and a verified pre-restore backup.
- Unknown schema versions: reject safely and explain that a compatible importer is required.

## 6. Data validation and limits

- Validate strings and array shapes before writing.
- Reject unexpected object fields where they could carry secrets or executable content.
- Do not execute imported content; render text as text.
- Define maximum file size, per-image size, total image count, and total payload limits based on mobile-browser testing.
- Handle quota errors, private browsing restrictions, unavailable IndexedDB, malformed JSON, digest mismatch, and interrupted transactions.
- If browser storage quota is insufficient, abort before replacing any current data.

## 7. Security and privacy

- Never include sessionStorage or access tokens.
- Never include authorization headers, cookies, or Worker secrets.
- Treat backups as sensitive user data because they may contain private drafts and generated images.
- Avoid sending backup contents to a server; local export/import should remain client-side.
- Explain that anyone holding the backup file may read its contents unless a separately designed encryption feature is implemented.

## 8. Acceptance test matrix

| Test | Expected result |
|---|---|
| Export empty project | Valid backup with zero counts |
| Export populated project | All profile fields, episodes, and images included |
| Export with no IndexedDB support | Clear error; no misleading partial backup |
| Tampered JSON / digest mismatch | Reject before modifying live data |
| Unsupported schema version | Reject before modifying live data |
| Restore into empty browser | All records restored and readable |
| Restore with duplicate episode IDs | Conflict preview; no silent overwrite |
| Restore with existing images | Imported images receive safe new IDs |
| Simulated quota failure | Existing data remains intact |
| Interrupted restore | Roll back or retain original state |
| Verify token exclusion | No token or authorization data in backup |
| Cross-device test | Export on A, restore on clean B, compare counts and image readability |

## 9. Rollout sequence

1. Implement export only. **Code now exists on `feat/producer-full-backup-export`; it is not merged or runtime-verified.**
2. Test export with real project data and inspect the JSON structure.
3. Implement backup validation and preview without writing.
4. Implement restore to an empty browser.
5. Add conflict handling and pre-restore snapshots.
6. Test failure cases and mobile storage limits.
7. Only then enable Replace mode.
8. Update user documentation and mark LUNA-001 partially or fully resolved only against the defined acceptance tests.

## 10. Export implementation notes — 2026-11-25

- Producer adds a dedicated full-backup download action.
- Export reads the saved profile and complete episode array from localStorage, plus every image record from IndexedDB. If `lunaEpisodes` has never been stored, it includes the same three bundled seed episodes currently shown by the dashboard and marks the source as `bundled-seed`.
- Export validates the recognized profile fields, episode fields, and image payload structure; it stops rather than silently dropping malformed records or unknown episode fields.
- SHA-256 is calculated over a canonical payload whose object keys are recursively sorted (`recursive-sorted-object-keys-v1`). The digest is included in the JSON.
- The JSON records schema version, source origin/build, included flags, episode/image counts, and digest metadata.
- Diagnostics and Worker endpoint are excluded by default; session token is never read or exported.
- Large files above 30 MiB trigger a confirmation before download. This is a caution, not a tested mobile memory limit.
- **Not yet verified:** real populated-browser export, image-heavy memory behavior, actual digest recomputation from downloaded file, token absence in downloaded artifact, or cross-device restore.

## 11. Definition of done

The feature is not complete until backup and restore pass the entire acceptance matrix on at least two separate browser profiles/devices, including an image-heavy project and a forced failure case. Successful download alone is not proof of recoverability.


### Empty image-library behavior clarification — 2026-11-25

- Acceptance test requires an empty project export to succeed with zero image records. A never-created IndexedDB database is now treated as an empty image library: the implicit database creation is aborted and the exporter returns an empty array without persisting a database.
- An existing database with a missing `images` store, blocked open, read error, malformed record, or aborted read transaction still fails closed.
- Static source patch only; browser verification of absent-database behavior remains required.


## 12. Non-destructive restore preview — 2026-11-29

- Added `backup-restore-preview.js`, loaded by Producer after the full-backup export control.
- The user can select a local JSON backup. The preview validates the format marker, schema version, required profile/episode/image fields, supported image data URL prefix, record counts, canonicalization identifier, and SHA-256 digest before displaying a summary.
- The preview reports profile presence, episode/image counts, approximate encoded image bytes, source origin, backup timestamp, and duplicate episode IDs inside the archive.
- Imported strings are displayed only through `textContent`; the selected file is never uploaded, evaluated, or written to localStorage or IndexedDB.
- There is no restore/merge/replace execution action. The existing browser data is untouched. A read-only live-browser comparison and a separate replace-only impact-plan preview are available; neither performs writes. Pre-restore snapshot, atomic IndexedDB transaction, rollback, quota handling, and actual import remain unimplemented.
- Added `tests/backup-restore-preview.test.cjs` and CI coverage for valid SHA-256, tampering, malformed image data, unsupported schema versions, duplicate IDs, and the explicit non-destructive preview result.
- **Not yet verified:** real Android file-picker behavior, large-file memory behavior, and end-to-end file selection on the published Producer page. Passing Node tests is not a real-device test.


### Read-only live-browser comparison — 2026-11-29

- After a backup passes schema and SHA-256 validation, the user can request a second, read-only comparison against the current browser profile, saved episode IDs, and IndexedDB image count/record IDs.
- The comparison reports shared episode IDs, IDs found only in the backup or only in the browser, duplicate current episode IDs, whether the character profile differs, image source-ID overlap, and backup images without source IDs.
- When `lunaEpisodes` is absent or null, comparison follows the dashboard behavior and uses its three bundled seed episode IDs (1, 2, 3).
- IndexedDB is opened at the existing version and read through a readonly transaction. If the image database has never existed, the attempted implicit creation is aborted and reported as an empty library.
- This comparison is informational only. It does not merge, import, replace, delete, or write browser data. Matching IDs do not prove that records are byte-identical.
- Automated tests cover profile differences, shared and backup/current-only episode IDs, duplicate current IDs, and image source-ID overlap.


## 13. Restore-engine safety architecture — design gate (2026-11-29)

The comparison step is not authorization to write. The first restore implementation must be **replace-only**; merge is deferred because episode IDs and image auto-increment keys can collide or change ordering.

### Required preconditions
1. Parse and validate the entire archive, verify SHA-256, and reject unknown fields/schema versions before touching storage.
2. Show the live-browser comparison and explicit replace summary (profile, episode count/IDs, image count, and estimated bytes).
3. Estimate storage headroom where the browser exposes it; treat estimates as advisory and still handle quota errors.
4. Persist a complete pre-restore recovery snapshot of the old profile raw value, old episode raw value, and all old image records. Read it back and verify counts/digest before any live write. If snapshot persistence or verification fails, abort with live data unchanged.
5. Persist a durable journal state before starting live writes.

### Two-store commit and recovery protocol
- Browser data lives in localStorage and IndexedDB; there is no transaction spanning both. Do not claim atomicity across them.
- Use a durable journal with explicit states such as prepared, applying, and committed. Store the previous localStorage values and a pointer/digest to the verified image snapshot.
- Apply the new image library in one IndexedDB readwrite transaction (clear old image rows, then add validated new rows in archive order without carrying old auto-increment primary keys). The transaction must abort as a unit on any request/quota error.
- Only after the image transaction commits, set/remove the profile and episode localStorage keys according to the archive. Then persist the committed journal state.
- On startup of both Producer and Dashboard, inspect the journal before allowing edits. If state is prepared or applying, restore the old image snapshot and exact previous localStorage raw values, verify the rollback, and only then clear the journal. If state is committed, finalize cleanup without rolling back.
- If automatic rollback cannot be verified, retain the journal, block further restore attempts, and show a recovery-required state. Never silently clear an unresolved journal.
- Snapshot/journal storage must be independently readable and quota-checked. A failed snapshot write must happen before any live data mutation. A snapshot that cannot be read back and verified is not a valid rollback point.

### Explicit non-goals for first release
- No merge mode, partial import, silent conflict resolution, automatic overwrite, or restore of diagnostics/Worker secrets.
- No claim of atomic cross-store transactions. The journal protocol provides crash recovery/compensation; it must be tested under forced tab close, transaction abort, quota failure, and localStorage write failure.
- No production restore button until the recovery snapshot, journal recovery on both pages, image transaction, and rollback acceptance tests are implemented and pass on real browsers/devices.


### Large-file preview memory preflight — 2026-11-29

- Before calling File.text(), the preview checks the selected file's reported size. Files larger than 30 MiB require an explicit confirmation; declining exits before allocating/reading the file contents.
- This mirrors the export-side warning but is not a hard memory cap. Accepted large files still require real-device memory testing, and browsers may report file size differently or have lower practical limits.
- Regression coverage asserts that declining a 31 MiB file does not call its text() method.


### Read-only comparison memory safeguard — 2026-11-29

- The live-browser comparison now scans the IndexedDB image store with `openCursor()` and retains only record IDs/counts. It no longer calls `getAll()` or materializes image data URLs just to compare an archive.
- This avoids a second full image-library allocation during comparison, which matters on mobile browsers.
- A regression test fails if the comparison path calls `getAll()`, and verifies that only IDs/counts are returned.


### Read-only replace-impact plan — 2026-11-29

- Added a separate button that calculates the impact of a future replace-only restore using the already validated archive and a fresh read-only scan of current browser state.
- The report identifies whether the profile would be replaced or cleared, the current/incoming episode and image counts, and the fact that imported images must receive fresh IndexedDB auto-increment keys rather than reusing source IDs.
- The plan is blocked when the archive contains duplicate episode IDs or duplicate image source IDs. It lists the required safety dependencies: verified pre-restore snapshot, quota preflight, one IndexedDB image transaction, localStorage compensation, durable journal, and startup recovery.
- The button only computes and displays a plan. It does not clear, add, replace, import, or write any profile, episode, image, journal, or backup data.
- Regression tests cover duplicate-ID blockers, the fresh-key policy, required recovery dependencies, and readable line breaks in the plan report.
- This is not a restore implementation and does not prove the plan can be committed safely. All design-gate requirements in Section 13 remain mandatory.


## 14. Journaled restore coordinator core — 2026-11-29

- Added `restore-engine-core.js`, a browser-independent coordinator that defines the replace-only restore and startup-recovery protocol against explicit storage adapters.
- Restore validates the archive, rejects duplicate episode and image source IDs, captures the live profile/episode raw values and full image rows, runs quota preflight, persists the snapshot, and reads it back for exact verification before writing a journal or touching live data.
- The coordinator persists `prepared` then `applying`, replaces images through one adapter transaction, updates the two localStorage raw values, verifies the resulting state (ignoring newly generated IndexedDB primary keys for imported images), then marks `committed`.
- Any failure after the journal is written triggers compensating rollback and exact snapshot verification. If rollback cannot be verified, the coordinator retains a `recovery-required` journal and refuses another restore. Startup recovery rolls back `prepared`, `applying`, `rolling-back`, or `recovery-required` states; `committed` journals are finalized without rollback.
- The coordinator requires an adapter-provided exclusive lock for both restore and startup recovery; a browser adapter must use a cross-tab mechanism such as the Web Locks API and fail closed when unavailable.
- Added `tests/restore-engine-core.test.cjs` and CI checks for successful commit, localStorage write failure and verified rollback, retained recovery-required state on rollback failure, snapshot read-back failure before live writes, quota preflight failure, duplicate-ID rejection, pending-journal blocking, interrupted-startup rollback, and committed-journal cleanup.
- **Integration boundary:** this is the tested coordinator core only. No IndexedDB recovery-database adapter exists yet; the module is not loaded by Producer or Dashboard; startup gating, cross-tab exclusion, real quota accounting, and browser/device crash tests are not implemented. Therefore no user-facing restore execution control is enabled and this does not constitute end-to-end restore readiness.


### Browser recovery adapter and automated transaction tests — 2026-11-29

- Added `restore-browser-adapter.js`: separate durable recovery IndexedDB database, out-of-line auto-increment snapshot keys (keeps snapshot payload unchanged), singleton active journal, atomic image-store replace/rollback transactions, exact raw localStorage preservation, quota headroom preflight, and fail-closed Web Locks requirement.
- Added `tests/restore-browser-adapter.test.cjs`, a Node IndexedDB transaction harness covering snapshot read-back shape, journal lifecycle, fresh image keys, exact image rollback, coordinator commit through the browser adapter, quota rejection, missing-lock rejection, and transaction abort preserving the previous image library.
- A test initially exposed a real schema issue: an inline auto-increment keyPath was mutating the snapshot payload with an `id`, which would fail the coordinator's exact snapshot read-back comparison. The store now uses an out-of-line auto-increment key and the regression test verifies the snapshot stays unchanged.
- CI runs #533 and #534 passed all four jobs at head `9e77f9100a6cf3f9fae1d85ff7118b382ce5405c`, including the new adapter integration harness.
- A further transaction-abort regression test is now included at head `b4bd1b367c6b5539eb8cb029e0f06363de5015cc`; its CI is pending.
- **Not yet wired:** no Producer/Dashboard startup gate, no active restore UI, and no production use of this adapter. Tests use a deterministic IndexedDB shim, not a real Android/Chrome browser. Real-device transaction/quota tests, startup recovery ordering, and cross-tab interruption tests remain required. No live user data has been modified.


### Startup recovery gate integration — 2026-11-29

- Added `restore-startup-gate.js` and loaded the coordinator, browser adapter, and gate as the first scripts in both `index.html` and `producer.html`, before either page's application scripts.
- The gate places the page body in an inert/busy state while it checks the durable journal. A clean state or committed journal cleanup releases the page. A verified rollback keeps the page blocked and reloads after DOM readiness so application memory is rebuilt from restored storage.
- If recovery cannot be verified, required scripts are missing, or the browser lacks Web Locks, the page stays blocked and displays a retry path; it does not silently continue into potentially inconsistent data.
- Added startup-gate tests for clean startup, committed cleanup, rollback/reload, failure/retry, and static script-order checks on both pages.
- CI run #550 passed all four jobs at head `81acfa6ea37f1f7b84fa34d0d35fef9443e64d7c`.
- **Boundary:** this is first integration of startup recovery, not activation of restore/import. No restore button or import workflow exists. The gate can only recover a journal created by a future restore action or test harness. Real Android Chrome tests, interrupted-transaction browser tests, and end-to-end restore acceptance remain outstanding. The feature PR stays draft/unmerged.


### End-to-end adapter recovery contract tests — 2026-11-29

- Extended the browser-adapter harness to seed a durable `applying` journal, simulate partial image/profile/episode writes, run the actual coordinator recovery path, and assert the exact pre-interruption snapshot is restored and the journal is cleaned.
- Added the committed-journal path and verified that recovery finalizes cleanup without rolling back committed data.
- CI runs #554 (push) and #555 (pull request) passed all four jobs at code head `14081385db34950a9b8d767fcb5aec271203275e`.
- These tests exercise the real adapter/coordinator contract against a deterministic IndexedDB shim; they are not a substitute for Android Chrome or real-device quota/interruption testing.


### Memory-safe quota preflight review — 2026-11-29

- Replaced whole-object `JSON.stringify(snapshot)` / `JSON.stringify(backup.data)` sizing with incremental UTF-8 byte counting.
- Image data URLs are counted directly, without constructing a second full JSON string or a second encoded byte buffer containing the entire image library. Profile, episode and per-image metadata JSON are still measured.
- The reserve retains a 35% overhead margin plus 1 MiB. Missing quota APIs or insufficient headroom continue to fail closed before the snapshot or live writes.
- Added a 2 MiB image-payload regression test that asserts the preflight does not stringify the whole backup object or image array.


### Startup-gate execution and cross-tab boundary — 2026-11-29

- The startup gate is loaded before the application scripts and sets the page body to inert/busy while journal recovery runs. This blocks normal user interaction, but it does **not** suspend JavaScript execution: subsequent application scripts still execute while the asynchronous recovery promise is pending.
- Source audit of current startup paths found the Dashboard's initial render reads saved episodes and the Producer's automatic `restoreLatestLunaImage()` call reads the image library through a readonly transaction. The Producer also initializes/migrates the separate `lunaAiEndpoint` setting. No startup write to the restore-managed `lunaCharacterProfile`, `lunaEpisodes`, or image store was found in the inspected initialization paths. User-triggered profile/episode/image writes remain possible only after the gate releases the page.
- This source audit is not a browser execution trace. Before enabling restore/import UI, add an explicit startup barrier that prevents restore-managed application initialization from observing state before recovery completes, and coordinate every restore-managed write across all open tabs with the same cross-tab exclusion protocol. The current Web Lock is acquired by restore/recovery coordinator calls; ordinary writes in an already-open tab do not yet acquire it.
- The current adapter deliberately fails closed when Web Locks or StorageManager quota estimation is unavailable. Such browsers remain blocked at startup rather than bypassing recovery checks.
- No restore execution UI exists, so the new snapshot/journal/rollback path cannot yet be initiated from a selected archive. No live user data was modified by these additions.


### Clean startup on browsers without Web Locks — 2026-11-29

- Startup now performs a read-only journal probe when the browser does not expose Web Locks. If no journal exists, the page may proceed because restore/recovery writes remain unavailable in that browser.
- If any journal exists, startup remains blocked: the browser cannot safely acquire the required cross-tab exclusion to finalize or roll back the operation.
- This is not a general Web Locks fallback and does not enable restore in unsupported browsers. It only avoids blocking a clean browser profile with no pending recovery record.
- Regression coverage verifies both clean no-lock startup and fail-closed behavior when a journal is present. The new head has not yet produced a GitHub Actions run at the time of this note.


### Hard startup barrier and managed-write coordination — 2026-11-29

- `restore-startup-gate.js` now publishes its completion promise as `window.LunaRestoreStartupReady`. The Dashboard and Producer each keep application initialization in one ordered async bootstrap that awaits this promise before reading restore-managed profile, episode, or image data. A blocked or reload-required recovery result prevents application initialization; body `inert` remains an interaction safeguard, not the execution barrier.
- The browser adapter exposes `withAppWrite(callback)`, which uses the same `luna-restore-operation-v1` exclusive Web Lock as restore/recovery. Producer profile save/reset, Producer episode save, Dashboard episode save/reset, and the IndexedDB image-library write path now acquire this lock. Dashboard episode IDs are recalculated from storage inside the lock to avoid stale-tab lost updates.
- In browsers without Web Locks, ordinary app writes remain available only because restore/recovery is disabled there; startup still performs a read-only journal probe and blocks if a journal exists. This is not a lock fallback.
- Regression tests now assert the startup promise barrier, each managed write path's use of the shared lock, adapter lock name/mode, and no-lock normal-write behavior. GitHub Actions run #613 (`46257772927`) on code head `878e84bfb14e4b5fea13cf36e0188a84896043c2` passed all four jobs: static/QA, Preview Worker auth/health, Production Worker auth/health (read-only), and Cloudflare secret-binding audit. Duplicate run #612 on the same head also passed.
- Limitation: an already-open stale tab running older code does not know about this lock. Before any restore execution UI is introduced, add a stale-tab/version handshake or require all old tabs to reload, then validate this behavior in real browsers. No restore UI exists and no live user data has been changed.

### Stale-tab isolation decision gate — 2026-11-30

A Web Lock coordinates only code that actually requests that lock. A tab running an older deployed build cannot be assumed to call `withAppWrite`, listen for a version-change message, or voluntarily reload. Therefore a BroadcastChannel/localStorage handshake among upgraded tabs is not proof that every legacy tab has stopped writing. Browsers do not expose a reliable page API for enumerating and forcibly terminating every same-origin tab.

**Decision: do not enable restore/import execution against the current legacy storage keys while stale-tab writes remain possible.** A user instruction to close other tabs may be a useful operational precaution, but it is not a machine-verifiable safety guarantee and must not be represented as one.

Preferred engineering direction for a future implementation: introduce a versioned, isolated canonical storage namespace (for example, a new IndexedDB database/object-store generation) that old builds do not read or write. New builds must switch to that namespace through a single explicit migration/activation protocol; old builds may continue writing legacy keys, but those writes must not be imported back over an activated generation. The migration must account for profile, episodes, image library, reset flows, exporter, preview/comparison, diagnostics, and every read/write call site. A generation marker or pointer must be committed only after the new generation is fully populated and verified. Recovery must restore or select a complete generation, never mix stores from different generations.

Before implementation, produce a call-site inventory and a migration/rollback design. Add tests proving that simulated old-build writes to legacy localStorage and the legacy image database cannot mutate the active new generation, including after tab suspension/resume and interrupted migration. Then run real multi-tab Android Chrome tests. This is a design direction, not an implemented feature.

The existing Web Lock and startup barrier remain valuable for cooperating current-build tabs and recovery ordering, but they do not solve stale-build isolation. No restore execution UI exists, and no live user data has been changed.

### Restore-managed storage call-site inventory — 2026-11-30

Reviewed the current PR branch source for `index.html`, `producer.html`, `restore-browser-adapter.js`, `restore-startup-gate.js`, and `backup-restore-preview.js`.

| Data | Current storage | Read/write paths found | Restore coordination |
|---|---|---|---|
| Character profile | localStorage key `lunaCharacterProfile` | Producer bootstrap read; profile save and reset | Save/reset use `withAppWrite`; startup read occurs after the awaited recovery barrier; included in backup/restore snapshot. |
| Episode list | localStorage key `lunaEpisodes` | Dashboard bootstrap read; Dashboard add/save/reset; Producer episode save | Dashboard and Producer writes use `withAppWrite`; Dashboard recalculates IDs from current storage inside the lock; startup reads occur after the awaited recovery barrier; included in backup/restore snapshot. |
| Generated image library | IndexedDB database `luna-image-library`, object store `images` | Producer save image; latest-image restore/read; backup exporter and restore preview read | Producer image save uses `withAppWrite`; restore adapter performs replace/rollback; reads are not writes. Image library is included in backup/restore snapshot. |

#### Adjacent storage intentionally outside the current restore payload

- `lunaAiEndpoint` in localStorage: Producer reads/writes the Worker URL and default endpoint. This is a separate connection setting, not part of the current backup/restore payload and not a restore-managed key.
- `lunaDiagnostics` and `lunaVoiceDiagnostics` in localStorage: diagnostic logs are written by Producer error/report paths and read for diagnostic export. They are not part of the current restore payload.
- `lunaAccessToken` in sessionStorage: Producer reads the per-tab token for the current session. It is not part of the backup payload; do not export or persist it as part of a storage migration.

This inventory distinguishes restore-managed user content from adjacent operational settings. It does **not** prove that every asynchronous read/write path is race-free, nor does it establish stale-tab isolation. Before a new storage generation is designed, repeat this inventory after searching all source files and tests, and include every reset, migration, import/export, recovery, and background path. Keep the existing old-key storage read/write behavior unchanged until a complete migration design and compatibility test suite exist.

## 15. Versioned storage generation and stale-tab containment — design only (2026-11-30)

### Decision

Do not run destructive restore or migrate the live legacy keys in place while pre-generation tabs may still be open. A Web Lock protects only code that requests the same lock; an old build cannot be made to participate retroactively. BroadcastChannel, storage events, and reload prompts are useful signals but are not correctness barriers.

The preferred containment model is a **new, versioned canonical namespace** that legacy builds never address:

- Character profile and episodes: new, explicitly versioned localStorage keys (for example, `luna.v2.characterProfile` and `luna.v2.episodes`); exact names must be finalized after a complete read/write inventory.
- Images: a separate versioned IndexedDB database (for example, `luna-image-library-v2`) with its own schema/version.
- A small versioned activation record identifies the canonical generation and its schema. It must be written only after the target generation has been populated and verified.
- New-build reads and writes use only the selected canonical generation. No new-build code writes back to legacy keys or the legacy image database.
- Existing legacy keys/database remain intact and are treated as a recoverable source, not automatically deleted after cutover.

These names are examples, not approved runtime constants. No runtime code or data migration is authorized by this design note.

### Critical late-write rule

Generation isolation prevents a stale tab from corrupting the active generation, but it does **not** prevent that tab from making a late edit to the old generation after the new generation was copied. Because an old build may not emit any notification and a suspended tab can resume much later, no single final scan can prove that legacy storage will never change again.

Therefore:

1. Preserve the original legacy profile, episodes, and image database after activation; never delete them as part of cutover or routine cleanup.
2. Record a verified baseline fingerprint/count manifest for the legacy snapshot used to seed the new generation.
3. On every new-app startup and on safe lifecycle checkpoints (visibility/focus), compare legacy fingerprints/counts with the last observed baseline using bounded reads. Treat changes as **legacy late writes**, not as active-generation updates.
4. Keep changed legacy material quarantined and offer a read-only comparison/reconciliation path. Do not silently overwrite the active generation. For profile conflicts require an explicit field-level/user choice; for episodes use stable IDs plus content comparison; for images import as new records with a source-to-new-ID map.
5. After reconciliation, update the observed legacy fingerprint but retain the legacy source. If a very old tab writes again later, a subsequent scan must surface the new delta.
6. Show a persistent, non-blocking “older tab data may need review” indicator when the legacy generation differs or cannot be scanned. If quota/read errors prevent comparison, fail closed for destructive restore and clearly report that legacy changes could not be checked.

This is eventual detection and recovery, not a guarantee that a suspended old tab has stopped writing. The UI and documentation must say so plainly.

### Safe generation activation protocol (future implementation)

1. Inventory every read, write, delete, reset, seed fallback, export, preview, recovery, and diagnostic path. Confirm all active-data paths are generation-aware; credentials remain excluded.
2. Create the target generation without changing the activation pointer. Populate it from a stable legacy snapshot and record a migration manifest containing source generation, schema version, counts, and canonical fingerprints.
3. Read back the target generation independently and verify profile/episode content, image counts/content digests, and manifest equality.
4. Acquire the new-build exclusive Web Lock, re-read the current activation record, and perform a compare-and-set style activation only if the expected prior generation is unchanged. If the browser cannot provide the required lock or verification, abort without switching.
5. Switch the activation record only after all target stores are verified. The app then reloads and reads exclusively from the new generation.
6. Keep the legacy generation and migration manifest for recovery and late-write detection. Do not automatically garbage-collect it.
7. Reconcile later legacy deltas through an explicit preview and user-confirmed import into the active generation, protected by the same exclusive lock and the existing journal/snapshot rollback protocol.

The activation pointer is a logical cutover, not a cross-store atomic transaction. All writes must remain blocked while the pointer is switched and startup must verify the selected generation before enabling the app.

### Required acceptance tests before implementation/activation

- Old-build tab writes profile, episode, reset, and image data after cutover: active generation remains byte-for-byte unchanged.
- Old tab is suspended before cutover, resumes after days, writes legacy data, and the next safe scan detects and preserves the delta.
- Multiple stale tabs write conflicting edits; reconciliation reports conflicts without silent overwrite.
- New-build writes during migration/cutover are serialized; a failed lock or changed activation record aborts safely.
- Target generation verification failure, quota exhaustion, browser crash between store population and pointer switch, and crash immediately after pointer switch all recover without losing either source or target data.
- Missing/unreadable legacy store is surfaced as “unable to verify legacy changes”; it is never interpreted as “no late writes.”
- Repeated scans are bounded and avoid materializing image data URLs where IDs/digests suffice.
- Android Chrome real multi-tab tests cover suspended/resumed tabs, private/quota restrictions, transaction aborts, and reload behavior.

### Current status

Design only. No versioned keys/database, migration, activation record, restore UI, cleanup, production deployment, or user-data mutation has been implemented. Restore remains disabled. The legacy-retention and late-write reconciliation requirements are hard gates, not optional cleanup work.

## 16. Legacy late-write observation and reconciliation protocol — design only (2026-11-30)

Section 15 defines the containment policy. This section makes its detection/acknowledgement semantics explicit so a future implementation cannot accidentally erase a late write while updating its baseline.

### Observation record

Store the observation ledger in the new generation's recovery/metadata database, never in a legacy key that an old build can overwrite. A record should include:

- protocol/schema version and active generation ID;
- legacy source identifiers (profile/episode localStorage keys and legacy image database/store);
- scan ID, start/end timestamps, and whether each source completed successfully;
- per-source canonical digest and counts; for episodes/images, per-record stable source ID plus content digest where available;
- last fully acknowledged baseline manifest;
- pending staged-delta manifest IDs and reconciliation status.

Never include `sessionStorage.lunaAccessToken`, Worker endpoint credentials, diagnostics, or unrelated operational settings.

### Observe → stage → reconcile → acknowledge

1. **Observe:** acquire the new-build operation lock. Read the legacy profile/episode raw values and scan legacy image rows. Compute canonical per-record digests and a whole-source digest. Do not mutate legacy storage. Record scan start/end and source errors.
2. **Stability check:** repeat the bounded manifest scan and compare the two results. If they differ, classify the scan as unstable and retry later; do not claim a clean baseline. A matching pair only means no difference was observed between those two scans, not that an old tab cannot write immediately afterward.
3. **Stage:** compare the stable observation to the last acknowledged manifest. If there are additions, edits, or deletions, persist the exact observed changed records (or tombstone descriptors) into a pending-delta area in the new generation. Read back and verify the staged data and manifest before exposing the delta for reconciliation.
4. **Reconcile:** show a read-only diff first. Require explicit user decisions for conflicts. Profile fields must be resolved individually; episodes need stable-ID plus content comparison; image imports receive new active-generation IDs and retain the legacy source ID as provenance. Deletions are conflicts, not automatic delete commands.
5. **Acknowledge:** advance the acknowledged legacy baseline only after the staged delta is durably verified. If reconciliation is declined or fails, keep the pending delta and old baseline so the next scan cannot silently forget it.
6. **Repeat:** rescan at startup and safe visibility/focus checkpoints. Keep a persistent review indicator while a delta is pending, a source is unreadable, or a scan is unstable.

### Failure and consistency semantics

- If a legacy source cannot be read, its digest is unavailable, or the staging write/read-back fails, preserve the prior acknowledged baseline and report “legacy changes could not be verified.” Never convert an error into an empty source or a clean state.
- localStorage and IndexedDB do not provide one cross-store snapshot transaction. The manifest is an observation, not a globally atomic point-in-time snapshot. A two-pass stable scan narrows races but cannot eliminate them.
- An uncooperative legacy tab can write immediately after the last scan, or overwrite an earlier value before it is observed. The new app can detect the latest state that remains at scan time; it cannot guarantee recovery of every transient intermediate edit that was overwritten before observation.
- Do not delete or rewrite legacy data as part of scanning, staging, reconciliation, or acknowledgement. Preserve source data until a separately reviewed retention policy exists.
- Large image manifests must be processed incrementally; do not build a second in-memory copy of all image data URLs. Persist verified changed records in bounded batches, and abort without advancing the baseline if quota is insufficient.

### Additional acceptance tests

- A changed profile field is staged; simulated crash before acknowledgement leaves the old baseline and pending delta intact.
- A staged delta is acknowledged only after exact read-back verification; injected quota or read-back failure leaves the baseline unchanged.
- Episode add/edit/delete and image add/edit/delete are independently represented; deletes become tombstone conflicts and never silently delete active records.
- Two scans that differ are marked unstable; a failed second scan is not treated as a match.
- A legacy write immediately after a stable scan is detected on the next scan and does not alter active-generation data.
- A legacy value overwritten twice between scans is documented as an unobservable intermediate state; tests must not falsely assert recovery of that transient value.
- A scan interrupted during a large image library preserves the previous baseline and any already verified pending batches without duplicate application.
- Reconciliation failure or user decline retains the pending delta and review indicator across reload.
- Token, Worker endpoint, and diagnostic sentinels are absent from observation manifests and staged deltas.

### Status

Design only; no observation ledger, scanner, staged-delta store, or reconciliation UI is implemented. No legacy or active data is read or written by this documentation change. Restore remains disabled.

