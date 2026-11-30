# LUNA Project Ledger — Single Source of Truth

> Purpose: prevent lost decisions, repeated work, accidental use of rejected assets, and restarting from the wrong checkpoint.
> Status: initialized on 2026-11-25. This ledger is the project control document. It is not a claim that every historical asset or decision has already been recovered.

## 1. Operating rules (mandatory)
1. Read this file before every LUNA work session. Continue from the latest dated checkpoint below; do not restart an older audit or repeat completed checks.
2. Write every material decision here during the same work session. A decision is not durable until recorded in this repository.
3. Never silently promote a draft, experiment, generated image, or old archive asset to an approved reference.
4. Use explicit status labels only: APPROVED, REJECTED, EXPERIMENTAL, UNVERIFIED, SUPERSEDED.
5. A character reference is approved only when the user explicitly approves that exact image/version. Similarity, assistant preference, or a positive comment about an intermediate revision is not approval.
6. Rejected/superseded assets must remain recorded so they are not accidentally reused.
7. No production run may begin until the required character references, input assets, motion source, and cost/rights constraints are checked against this ledger.
8. Do not ask the user to repeat information already present here or in linked source artifacts. If evidence is missing, mark it UNVERIFIED and investigate.
9. Do not make changes directly on main for project work. Use a focused branch and a reviewable pull request.
10. Never report a test as passed unless the actual output was generated and inspected.

## 2. Project goals and constraints
- Project: LUNA & LEO, a realistic virtual couple with a cinematic, luxury European visual world.
- Current distribution focus: Instagram Reels; do not silently revert to the earlier YouTube-first plan.
- Cost constraint: ZERO-COST production path. No paid subscription, credit purchase, or service upgrade without the user's explicit approval.
- Quality requirement: highly photorealistic, natural human appearance and movement; stable identity across shots; believable faces, anatomy, hands, lighting, clothing, and environments. The user has described the target as comparable to the realism of Rostam Luti and expects an exceptionally difficult-to-detect AI result. This is a target, not a verified achieved score.
- If a free path cannot meet the quality requirement, report the limitation honestly. Do not lower the quality bar or incur costs to conceal the gap.
- Automation should minimize user effort, especially because the user often works from an Android phone.
- Do not expand secondary Studio features until the free, realistic video-production path has been demonstrated with inspected output.

## 3. Character identity registry

### LUNA
- Canonical visual reference: UNVERIFIED — not yet recovered and confirmed in this ledger.
- Historical text description found in a Producer draft: 27-year-old elegant European woman, long glossy chestnut-brown hair, hazel eyes, refined natural facial features, realistic skin texture, graceful natural proportions, understated luxury styling.
- This text is not proof of the final approved design.
- Several old café portraits in the Library show a hand resting against the cheek. They were considered unsuitable for an initial motion test because the hand is too close to the face. They are NOT approved canonical references.
- Do not use old café portraits, unrelated web images, or assistant-selected archive images as LUNA's canonical identity.
- Next action: recover the original design decisions and exact candidate image(s), compare revisions chronologically, then record the exact asset name/ID and approval evidence.

### LEO
- Canonical visual reference: UNVERIFIED — not yet recovered and confirmed in this ledger.
- Historical text description found in a Producer draft: 29-year-old elegant European man, neatly styled dark-brown hair, warm brown eyes, subtle natural stubble, realistic skin texture, athletic but natural proportions, tailored quiet-luxury clothing.
- This text is not proof of the final approved design.
- User rejected an earlier unattractive/non-natural-looking version and requested a more natural, handsome appearance. A later revision was considered improved but still needed more naturalism; that does not establish final approval.
- Do not substitute an old archive portrait or an unrelated couple image.
- Next action: recover the exact initial design and all subsequent revisions, then identify the latest explicitly approved version.

### Approval record
No final LUNA or LEO image is marked approved by this initial ledger. This is deliberate: uncertainty must remain visible rather than being replaced with guesses.

| Character | Exact asset/version | Status | Approval evidence |
|---|---|---|---|
| LUNA | Not yet recovered | UNVERIFIED | Not established |
| LEO | Not yet recovered | UNVERIFIED | Not established |

## 4. Production pipeline status
| Stage | Status | Evidence / next action |
|---|---|---|
| Original character concept recovery | IN PROGRESS | Search prior project conversations and Library chronologically |
| Final LUNA reference approval | BLOCKED | Exact approved asset not yet established |
| Final LEO reference approval | BLOCKED | Exact approved asset not yet established |
| Free driving-motion source | UNVERIFIED | Establish provenance, license, framing, and suitability |
| Wan-Animate-2 technical route | EXPERIMENTAL | Official Space/code reviewed; no LUNA/LEO output generated or inspected |
| End-to-end photorealistic Reel | NOT DEMONSTRATED | No qualifying finished output inspected |
| Automated publishing | NOT IN SCOPE YET | Do not build before production quality is proven |

### Wan-Animate-2 caution
- Reviewed Hugging Face Space: https://huggingface.co/spaces/hugging-apps/wan2-2-animate-2-14b
- The reviewed demo accepts a character image and a driving video and returns MP4.
- Free ZeroGPU capacity, queue time, and runtime are limited/variable. Do not assume daily capacity or a successful run.
- The model is not yet validated on the canonical LUNA/LEO references.
- A single-character run does not by itself solve scenes with both characters.
- No actual LUNA/LEO video generation has been verified as of this ledger's initialization.

## 5. Technical project anchors
- Repository: madahisaeid200-glitch/Luna
- Main website: https://madahisaeid200-glitch.github.io/Luna/
- Producer page: https://madahisaeid200-glitch.github.io/Luna/producer.html
- Cloudflare Worker endpoint historically used: https://orange-firefly-6434.madahisaeid200.workers.dev
- Main branch README describes the browser-first Studio, Worker, production-pack export, and prototype renderers. Those renderer prototypes are motion-graphics/text-card paths, not proof of photorealistic AI footage.
- Current documentation branch: docs/luna-single-source-of-truth
- Main branch was not modified when this ledger was initialized.

## 6. Session checkpoint
### 2026-11-25 — Ledger initialized
Problem addressed: project knowledge, decisions, assets, and checkpoints were scattered across chats, Library files, and repository history. Work repeatedly resumed from stale or incorrect material.

Confirmed facts:
- The Producer draft contains textual descriptions for LUNA and LEO, but those descriptions do not establish final visual approval.
- Previously inspected old LUNA café portraits commonly show a hand against the cheek and are poor first motion-test references.
- An old LEO portrait exists, but it is not established as the final approved LEO.
- No actual Wan-Animate-2 output featuring the canonical LUNA has been generated and inspected.
- The user explicitly objects to reusing old designs instead of the original/current approved designs.

Current task — do this next, in order:
1. Recover the original LUNA and LEO concept/design from prior conversations and Library assets, preserving dates and exact asset identifiers.
2. Build a chronological revision history for each character: original → revisions → rejected versions → explicitly approved version.
3. Record the exact approved reference image(s) here. If explicit approval cannot be found, keep status UNVERIFIED; do not invent a final design.
4. Only after character identity is locked, resume motion-source and Wan-Animate-2 feasibility testing.
5. Update this checkpoint with what was actually inspected, what passed/failed, and the next single action.

Do not do: restart old Worker/token diagnosis, modify Producer UI, create new character portraits, or run video generation before completing character-reference recovery, unless a new verified blocker makes that necessary.

## 7. Decision log
Append newest entries at the top. Each entry must state the date, decision/change, evidence, and affected files/assets.

| Date | Type | Decision / finding | Evidence |
|---|---|---|---|
| 2026-11-25 | Process | Establish this repository ledger as the mandatory project checkpoint and decision register. | Created on docs/luna-single-source-of-truth. |
| 2026-11-25 | Quality gate | Old archive portraits and unapproved drafts must not be treated as canonical character references. | User correction; exact final references still being recovered. |

## 8. Recovered historical design timeline (partial)

This section records evidence recovered from prior conversations. It deliberately distinguishes saved profile text and generation prompts from explicit approval of an exact image.

### 2026-10-28 — Original saved profile and first generation record
- LUNA profile: adult 27-year-old elegant European woman; long glossy chestnut-brown hair; hazel eyes.
- LEO profile: adult 29-year-old elegant European man; dark-brown hair; warm brown eyes; subtle stubble.
- Shared style: photorealistic luxury European fashion editorial; vertical 9:16; no logos or text.
- A FLUX generation was reported as successful and stored in the private browser library. The prompt described LUNA looking at the camera with a confident expression and cinematic lighting.
- Approval status: **UNVERIFIED**. The conversation record does not establish that the user approved that exact output. The exact Library asset ID still needs to be matched.

### 2026-10-31 — Hotel-suite and window looks
- One generation prompt described LUNA standing elegantly in a luxurious hotel suite.
- A later prompt described LUNA beside a large window with a city view, wearing a white evening gown, silver necklace, and earrings.
- The window-look generation timed out after 90 seconds; it must not be treated as a completed output.
- Approval status: **UNVERIFIED**. No explicit approval/rejection of the exact successful hotel-suite output was found in the retrieved record.

### 2026-11-01 — Profile reaffirmed; motion test distinction
- The same LUNA/LEO profile and shared photorealistic 9:16 editorial style were reaffirmed.
- A prior assistant reported a Wan 2.2 test using a test image, but explicitly noted that no dedicated LUNA-and-LEO video had been produced.
- Approval status: **UNVERIFIED** for character references; a generic test image is not a canonical character asset.

### 2026-11-24 — Studio profile check
- The saved Studio profile had editable LUNA/LEO “fixed appearance” fields and a shared visual style, but the retrieved record did not expose the actual appearance text or a reference-image approval.
- No redesign or final approval evidence was recovered from that check.

### Recovery conclusion
- The earliest retrievable concept is the October 28 profile above. It is the original **textual character concept**, not proof of the final visual image.
- The exact image generated on October 28, its Library ID, and any subsequent image approvals remain to be recovered from Library assets and full conversation records.
- Do not call a later image “the original design” solely because its prompt resembles this profile.
- Keep both canonical visual references **UNVERIFIED** until exact image identity and explicit user approval are connected.


## 9. Persistence and synchronization audit

### Confirmed architecture gap — 2026-11-24 source review
- The Producer source uses browser `localStorage` for the editable character profile (`lunaCharacterProfile`) and the dashboard/episode state is described as saved in the same browser.
- This means the Studio's working profile and some episode state are browser/device-local, not a reliable shared project database. They can be absent in another browser/device or after local browser data is cleared.
- The repository README also describes the dashboard episode list as browser-local storage.
- Therefore the project currently has two separate kinds of records:
  1. Repository-backed source and documentation (durable, versioned, reviewable).
  2. Browser-local Studio working data (not centrally synchronized).
- Do not assume a saved profile in one browser is available to another. Do not use browser-local data as the only canonical record for character identity, approved assets, decisions, or episode continuity.

### Required future remediation
1. Keep the repository ledger, decision register, and asset registry as the authoritative project record.
2. Create export/import backups for browser-local episodes and settings before any migration.
3. Design a central persistence layer for Studio records only after checking the existing Worker/API and security model. Never expose a private access token in public source or commit it to the repository.
4. Define stable IDs and version history for characters, approved reference assets, episodes, and production runs.
5. Add explicit sync status and conflict handling so a local draft cannot silently overwrite a newer approved record.
6. Verify recovery from a second browser/device before calling synchronization complete.

Status: **GAP CONFIRMED; CENTRAL SYNC NOT IMPLEMENTED.** No migration or code change has been made in this audit.


## 10. Session checkpoint — 2026-11-25 continuation

### Work completed in this session
- Recursively listed the Library image assets and found a set of 2026-11-21 character candidates that were not present in the earlier asset register.
- Visually inspected five exact image files and recorded their Library IDs, timestamps, and pose observations in `docs/ASSET_REGISTRY.md`.
- Opened PR #32 and merged it into main. Merge commit: `88a31ca0588f40771d4d28e662432ae71cccdd31`.
- No candidate was promoted to APPROVED. LUNA's canonical visual reference remains UNVERIFIED; LEO's canonical visual reference remains UNVERIFIED.
- Added a pilot-draft project playbook at `docs/PROJECT_SYSTEM_PLAYBOOK.md` on branch `docs/project-system-playbook-v0`. It is not yet merged or validated as a standard.

### Important new evidence
- Five additional 2026-11-21 images are visually grouped as LEO candidates.
- The black-suit portrait is the clearest neutral-pose candidate among those five inspected, but this is only a pose-suitability observation, not approval.
- Several newer LEO café/lounge portraits still have a hand close to the face.
- The LUNA image lineage is not yet recovered; do not infer her canonical image from these LEO files.

### Next actions
1. Review and merge the project playbook only after checking the complete diff and confirming it does not overstate current capabilities.
2. Continue Library inventory for remaining 2026-11-21 LEO candidates and 2026-11-19/earlier LUNA candidates; visually inspect before recording.
3. Recover the exact conversation prompts and user approval statements that connect candidate images to the design revision sequence.
4. Add an Issue & Learning Register to LUNA and record the already confirmed persistence gap as a tracked issue.
5. Keep production/video tests blocked until the exact character references are recovered and approved.

### Explicitly not completed
- No final LUNA/LEO image approval.
- No photorealistic LUNA/LEO video generation or visual quality pass.
- No central database, cross-device sync, or browser-data migration.
- No automated project-management enforcement.
- No validated multi-project standard yet.


## 11. Issue tracking established — 2026-11-25
- Created `docs/ISSUES_AND_LEARNINGS.md` in a review branch.
- First tracked issue: **LUNA-001 — Studio data is browser-local rather than centrally synchronized**.
- Severity is marked HIGH because of data durability and continuity risk; status remains OPEN.
- The record distinguishes the confirmed architecture gap from a runtime bug, documents containment, and defines regression tests required before closure.
- No persistence code was changed. The next technical action is to map all Producer localStorage keys and read/write paths before proposing a migration.


## 12. Producer storage inventory — 2026-11-25
Reviewed current `producer.html` and `index.html` source on main. Confirmed:
- localStorage keys: `lunaCharacterProfile`, `lunaEpisodes`, `lunaAiEndpoint`, `lunaDiagnostics`, `lunaVoiceDiagnostics`.
- sessionStorage key: `lunaAccessToken` (private credential; explicitly excluded from backups).
- IndexedDB database: `luna-image-library`, object store `images`, storing generated image data URLs, metadata, timestamps, and auto-increment IDs.
- Dashboard and Producer both use `lunaEpisodes`; dashboard reset removes that key.
- Existing diagnostic export is not a full backup: it does not export the full episode collection and IndexedDB image payloads.
- Diagnostic histories are bounded (30 general events / 20 voice events in observed write paths); they are not a complete audit trail.

Updated `docs/ISSUES_AND_LEARNINGS.md` with exact source evidence and refined backup requirements. No runtime code changed. The next step is to specify and review a non-destructive backup/restore design before implementation.


## 13. Backup/restore design — 2026-11-25
- Added `docs/BACKUP_RESTORE_SPEC.md` on branch `docs/backup-restore-design`.
- The design covers character profile, episode records, IndexedDB images, optional bounded diagnostics, optional Worker endpoint, and strict exclusion of access tokens.
- Restore is two-phase: validate/preview first, then create and verify a pre-restore snapshot before writing. Silent overwrite is prohibited.
- README now links all project-control records so future sessions and collaborators can find the source of truth.
- This is design documentation only. No export/restore UI or runtime code has been implemented or tested.

## 14. Visual lineage recovery — 2026-11-28

- Recovered and visually inspected four exact Library image assets: the 2026-10-25 legacy LUNA & ALEX composite, two 2026-11-19 single-frame couple portraits, and a 2026-11-19 black-clad six-panel portrait collage.
- Important identity distinction: the October 25 composite explicitly labels the male character ALEX. It must not be silently relabelled as LEO or treated as proof of LEO's face.
- The two November 19 couple portraits are provisional later LUNA/LEO candidates only. No user approval evidence was connected to either file; canonical references remain UNVERIFIED.
- The black-clad six-panel collage is a comparison sheet, not a clean image-to-video source. One female full-body panel uses exaggerated proportions that do not meet the project's natural-proportion preference.
- Added Library file IDs, timestamps, observations, and safeguards to docs/ASSET_REGISTRY.md.
- No image was promoted to APPROVED; no live image/video generation was run; no production code or main-branch file was changed.
- Next: recover the user's exact approval/rejection statements from the conversation lineage; then compare candidate faces against those decisions. Keep all video generation gated until canonical references are approved.



## 15. Session checkpoint — 2026-11-28 (post PR #40)

### Completed in this session
- Re-checked repository PR state and the latest control documents before continuing; no Worker/token diagnosis or old setup was repeated.
- PR #39 is merged to main (merge commit c625733158dcdd4400e72e1aa5ed549eabe00c2b). Its character-realism QA protocol and controlled video-model evaluation plan remain documentation only; no model was selected and no generation was run.
- PR #40 added the canonical character reference-pack specification. Quality-gate workflow run #401 completed successfully across all four jobs (Preview auth/health, production read-only auth/health, Cloudflare secret-binding names audit, and static/QA tests). The one-file docs-only PR was marked ready and squash-merged as 7ffd7616486e2de7146590772d076fdfa7b151cd.
- The new specification defines exact candidate IDs, separate single-character candidate review, neutral multi-angle and full-body reference packs, locked/flexible/scene-dependent traits, explicit user approval evidence, identity/anatomy QA gates, versioning, and cost/privacy safeguards.
- No image was generated, no existing image was promoted to APPROVED, no production code or Worker configuration was changed, and no paid generation was initiated.

### Backup export PR #37 — current verified state
- PR #37 remains OPEN and DRAFT on feat/producer-full-backup-export; current head 3db9fc65116c93357b713edce2e5945316b20bec. Its reported mergeability is false against the older main base; do not force-merge or bypass review. Reconcile the branch against current main and re-run its checks before any merge decision.
- Automated browser-shim regression runs #396 and #397 passed, including exporter payload, seed fallback, SHA-256 recomputation inside the test harness, privacy exclusions, fail-closed validation, and download-link lifecycle assertions.
- These tests do NOT verify that a real Android browser saved a file. Still outstanding: real populated-browser export, inspection of the downloaded JSON, independent digest recomputation from that actual file, mobile memory/quota behavior, and restore on a separate browser/device.
- Keep the feature unmerged until the real-browser export and actual-file digest checks are completed. Restore and cross-device recovery remain unimplemented.

### Character identity / production gate
- Canonical LUNA and LEO image references remain UNVERIFIED. The 2026-11-19 candidate images and comparison collage remain unapproved; the 2026-10-25 LUNA & ALEX composite is not a LEO reference.
- The exact next production-preparation task is to assemble a small, separately labeled candidate review set from recoverable Library assets and map each candidate to its exact prior feedback. Do not create new portraits or start image-to-video until the reference identity is explicitly approved.
- Once both reference packs are approved, begin with the smallest controlled video comparison described in docs/CHARACTER_REALISM_QA_PROTOCOL.md; no paid request without explicit approval and a hard budget ceiling.

### Next actions (ordered)
1. Reconcile PR #37 with current main without losing its six-file backup-export work; retain draft status until real-browser verification is complete.
2. Recover exact LUNA/LEO candidate-to-feedback mapping and prepare the review set; keep all candidates non-canonical until explicit approval.
3. Continue only after the real mobile download test or character-reference evidence is available; do not claim either as complete based on CI or documentation.


## 16. Full-backup export implementation — 2026-11-25

- Created feature branch `feat/producer-full-backup-export` from `main`; no direct main changes.
- Added a dedicated “دانلود پشتیبان کامل پروژه” action to Producer's Character Manager.
- Export contents: saved character profile (recognized fields only), full `lunaEpisodes` array, and all `luna-image-library/images` records including image data URLs, metadata, timestamps, and source IDs.
- Added strict validation for profile/episode/image structures; unknown episode fields abort export instead of being silently copied.
- Added schema/version/source/count metadata and SHA-256 integrity digest over recursively sorted canonical payload.
- Diagnostics, Worker endpoint, sessionStorage, and `lunaAccessToken` are excluded. The token is never read by the exporter.
- A warning confirmation appears above 30 MiB; this is a precaution, not a validated mobile-browser limit.
- Updated backup spec and LUNA-001 issue record to reflect implementation-in-review.

### Verification state
- Opened draft PR #37: https://github.com/madahisaeid200-glitch/Luna/pull/37 (head at first review snapshot `0888aa07bea4c8668f9749e753b6ae58f3efd519`; 4 files changed).
- Reviewed the PR diff: only `producer.html`, the backup specification, issue register, and project ledger are changed.
- Ran a Node JavaScript syntax check on the added exporter logic; it passed. GitHub combined commit status currently reports no status entries, so CI is not confirmed.
- No real browser export/download has been run. No populated project JSON has been inspected. No digest has been recomputed from a downloaded file. No mobile memory/quota behavior has been tested.
- Do not merge or mark LUNA-001 verified until the relevant checks pass.

### Next action
1. Keep PR #37 unmerged while GitHub checks are absent and real-browser verification is outstanding.
2. Run the exporter in a browser profile with populated profile, episodes, and image library; inspect the downloaded JSON and independently recompute the digest.
3. Only after those checks pass, decide whether to merge; do not claim portability until restore is tested on a second browser profile.


### Follow-up review — 2026-11-25

- Source inspection found an edge case: the dashboard displays three bundled seed episodes when `lunaEpisodes` is absent, while the first exporter draft would have written an empty episode array.
- Fixed the exporter to include those exact three dashboard seed episodes when localStorage has no saved array, and record `source.episodes = bundled-seed`; saved arrays are still exported unchanged after schema validation.
- Re-ran parser validation on the exact added exporter script using the JavaScript runtime: syntax PASS. Evaluated the embedded seed array: 3 entries, all match the episode schema.
- This is a static source-level check only; it does not simulate browser APIs, IndexedDB, download behavior, or real user data.
- PR #37 remains draft and unmerged. Latest reviewed PR head: `e861d7945811b43a8250fa1e1e65052b0eab319b`. GitHub reports no workflow runs or commit status entries for this head; PR #37 remains draft and unmerged.


### Follow-up safety fix — 2026-11-25

- Reviewed the latest PR head and found that `readAllImages()` resolved an empty image list when the IndexedDB database or `images` object store was absent. This could falsely label an incomplete archive as a full backup.
- Updated `producer.html` on this feature branch: `onupgradeneeded` now aborts creation of a missing/empty database, request errors fail the export, and a missing `images` store explicitly rejects instead of returning `[]`.
- GitHub confirmed the updated file content and blob SHA `3c5468d9dc3bfbd5e0fa8f7be7347aca4a2b9ffc`; commit `7ac0f92f9187f82bebbb3d39437c0c8f5be95e44` is the current PR head at this checkpoint.
- GitHub Actions quality-gates run #385 is queued. Combined commit status has no status entries yet. Static patch inspection passed; real browser IndexedDB behavior and populated-data export remain unverified.
- PR #37 stays draft and unmerged. Do not merge until CI and real-browser verification pass.


### IndexedDB export transaction completion hardening — 2026-11-25

- Follow-up audit found that the exporter resolved its image-read promise on the getAll() request success event, before the enclosing readonly transaction's complete event.
- Updated readAllImages() to retain validated rows and resolve only after tx.oncomplete; aborts and request errors reject the export. Validation failures abort the read transaction and fail closed.
- Verified the exact updated producer.html block on branch feat/producer-full-backup-export (blob 21c2c47e356ba669ef98f96950f66d3c57ee8421).
- This is static code verification only. Real-browser export with populated IndexedDB data and forced transaction failure remains outstanding; do not merge on this basis.


### Empty IndexedDB library acceptance alignment — 2026-11-25

- Cross-checked exporter behavior against the backup spec's explicit “Export empty project” acceptance test. A project that has never stored an image has no IndexedDB database; rejecting that state would make the documented empty-project backup impossible.
- Updated `readAllImages()` to detect the implicit first-time database upgrade, abort creation, and return zero images. Existing databases with a missing store and all actual read/transaction errors continue to reject.
- Updated backup specification to make this distinction explicit. This is static source verification only; test in a real browser before merge.


### 2026-11-25 — Backup digest specification alignment
- A focused code/spec audit found stale specification wording claiming canonical JSON serialization had not yet been specified, although the exporter already implemented recursive sorted-object-key canonicalization and SHA-256 over the `data` payload.
- Updated `docs/BACKUP_RESTORE_SPEC.md` to describe the implemented algorithm precisely: lexicographically sorted object keys, preserved array order, recursive serialization, UTF-8 encoding, hexadecimal SHA-256 digest, and JSON normalization of image metadata.
- Independent digest recomputation from an actual downloaded backup and cross-browser test vectors remain pending; this documentation correction does not count as runtime verification.
- PR #37 remains draft and unmerged; main remains unchanged.


### 2026-11-28 — Backup export regression verification

- Enabled the quality-gates workflow on pushes to `feat/producer-full-backup-export`; prior to this correction, the new test file had no workflow run on its head.
- Workflow run #396 (`730ee612f7ede4cebc84ae48253cb827c4f343b4`) passed all four jobs: Preview Worker auth/health, production Worker auth/health (read-only), secret binding name audit, and static/QA tests including the browser-shim backup suite.
- Strengthened `tests/backup-export.test.cjs` to verify the download link receives the Blob URL and a JSON filename, is attached and clicked, is removed afterward, and its object URL is revoked.
- Workflow run #397 (`aba7ed00f24bb72fc9ee0bf3478d9b6ff744cad9`) passed all four jobs, including the strengthened download-link lifecycle assertions.
- These tests execute the actual embedded exporter in a Node browser shim. They are not a real Android browser download, do not inspect a file saved by the user's browser, and do not validate mobile storage limits or cross-device restore.
- PR #37 remains draft and unmerged. Real populated-browser export and independent digest verification from the downloaded file remain required before merge; restore remains design-only.




### 2026-11-29 — PR #37 reconciliation and early memory preflight

- Reconciled the backup-export branch with current `main` by creating a two-parent merge commit; the merge tree retained all six PR-specific paths and incorporated the four newer main-branch documentation updates. The main branch itself was not changed.
- Current PR head at this checkpoint: `a16e954ede52fbda83abcb264c660a852a913576`. GitHub reports PR #37 open, draft, `mergeable_state=clean`, and the branch is 0 commits behind `main`.
- Updated `producer.html` to scan IndexedDB image records with a cursor and estimate backup size before calling `getAll()`. If the estimate exceeds 30 MiB, the user is asked before the full image payload is loaded into memory. The exact final serialized size check remains as a second guard.
- Extended `tests/backup-export.test.cjs` with an oversized-image case that declines the preflight prompt and asserts that `getAll()` was never called. Latest quality-gate run for this checkpoint passed all four jobs, including static/QA and the new `BACKUP_PREFLIGHT` regression.
- This is an early-allocation safeguard, not a proof of low memory use on Android. Cursor scanning, the later full payload, canonical serialization, WebCrypto digest, and Blob creation still require real-device measurement.
- Real populated-browser download, inspection of the saved JSON, independent SHA-256 recomputation from that file, mobile quota/memory behavior, and restore on a separate browser/device remain unverified. Keep PR #37 draft and unmerged.


### 2026-11-29 — Non-destructive backup validation preview

- Added `backup-restore-preview.js` and wired it into Producer immediately after the full-backup download control.
- The new local-file preview validates the versioned backup structure, strict profile/episode/image record shapes, counts, canonicalization identifier, and SHA-256 digest. It displays metadata, record counts, approximate image bytes, and duplicate episode IDs.
- The preview does not upload the selected file, execute imported content, or write to localStorage/IndexedDB. It has no import, merge, or replace control.
- Added `tests/backup-restore-preview.test.cjs` and a dedicated CI step. Latest static job logs show both `BACKUP_RESTORE_PREVIEW: PASS` and `BACKUP_RESTORE_NON_DESTRUCTIVE: PASS`; the exporter regression tests also passed.
- CI caught two test-harness DOM mock gaps during development; both were corrected. The product preview code passed syntax validation and its regression suite on the latest run.
- Latest known branch head for this implementation before this ledger update: `20f5a1dc5ec3bd0bd0f17d1353faf234f536128f`. Static/QA, production auth, and preview auth checks completed successfully on that commit; Cloudflare binding audit had one duplicate check-run still in progress at the last poll.
- PR #37 remains draft and unmerged. The actual restore engine is still not implemented: live-data conflict inspection, verified pre-restore snapshot, transactional IndexedDB writes, rollback, quota-failure handling, and cross-browser recovery remain required. Real Android file selection and downloaded-file inspection are also still unverified.


### 2026-11-29 — Read-only comparison with current browser data

- Added a second step to the backup preview: after SHA-256/schema validation, the user can compare the archive with the currently open browser's saved character profile, episode IDs, and IndexedDB image count/IDs.
- The comparison reports profile difference, shared/backup-only/current-only episode IDs, duplicate IDs in current browser storage, source-ID overlap for images, and backup images lacking a source ID.
- If the dashboard episode key is absent or null, the comparison mirrors the dashboard's three bundled seed IDs (1, 2, 3). IndexedDB reads are readonly; an absent database is not persisted.
- Added regression assertions for profile difference, episode ID intersections and differences, duplicate current IDs, and image source-ID overlap. The existing CI step already executes this test file.
- No restore/import/write path was added. This remains a dry-run comparison; same IDs do not establish byte-for-byte record equality. Actual restore still needs a recoverable cross-store transaction/journal strategy, quota and rollback tests, and real-device acceptance.


### 2026-11-29 — Live-browser comparison and restore safety design gate

- Added a read-only comparison action to the local backup preview. It compares current profile presence/content, saved episode IDs (including dashboard seed fallback IDs when storage is absent/null), current image count and IndexedDB IDs, backup source-ID overlap, and duplicate episode IDs.
- The comparison uses readonly IndexedDB access and makes no localStorage or IndexedDB writes. It does not authorize or perform restore.
- Added regression coverage for profile difference, shared and one-sided episode IDs, duplicate current IDs, and image source-ID overlap.
- CI on code head `7dccd37cca3e628fa6c58fb334b39017ee67f204`: static/QA tests, Preview Worker health/auth, Production Worker health/auth, and Cloudflare binding-name audit all completed successfully. Logs explicitly show `BACKUP_RESTORE_PREVIEW: PASS`, `BACKUP_RESTORE_COMPARE: PASS`, and `BACKUP_RESTORE_NON_DESTRUCTIVE: PASS`.
- CI initially exposed a missing event-listener method in the Node DOM test shim; the shim was corrected. The next code-head run passed all four quality gates.
- PR #37 remains open, draft, and unmerged. Real Android file selection/download and independent digest inspection remain unverified.
- Added a restore-engine design gate: replace-only first release, verified pre-restore snapshot, durable journal states, atomic IndexedDB image transaction, exact localStorage rollback, startup recovery on both Producer and Dashboard, and fail-closed quota/rollback behavior. No destructive restore button until this protocol is implemented and fault-tested.


### 2026-11-29 — Large backup preview memory preflight

- Added a 30 MiB pre-read confirmation to the backup-file picker. If the user declines, File.text() is not called and the full JSON is not loaded into memory.
- Added regression coverage using a 31 MiB fake file and an assertion that its text() method is never invoked after declining.
- This is a warning, not a memory cap; accepted large-file preview still needs real Android/browser memory testing.


### 2026-11-29 — Memory-safe live comparison

- Changed the restore-preview comparison's live IndexedDB inspection from `getAll()` to an `openCursor()` scan that collects only image record IDs and a count. Image data URLs are not copied into memory for an ID-overlap report.
- Exposed the read-only state reader to the test harness and added a regression assertion that `getAll()` is never called during comparison.
- Syntax checks pass locally through the GitHub file retrieval harness. CI for commit `be82d55ba9659962f8273cd8d9d00e7bebb1069c` was queued at the time of this ledger update; do not report the new test as CI-passing until that run completes.
- No restore writes were added. Real Android browser testing remains outstanding.


### 2026-11-29 — Read-only restore impact plan

- Added a distinct “پیش‌نمایش اثر بازیابی (بدون اجرا)” action after a backup passes schema/SHA-256 validation.
- The plan is explicitly replace-only: it shows current vs incoming profile/episode/image counts, treats a null incoming profile as a clear operation, and requires fresh IndexedDB auto-increment keys for imported images.
- Duplicate episode IDs and duplicate image source IDs in the archive block the plan. The report lists the pre-restore snapshot, quota preflight, IndexedDB transaction, localStorage compensation, durable journal, and startup recovery requirements.
- No restore writes or destructive controls were added. The plan is informational only and cannot be used to claim restore readiness.
- Added regression coverage for duplicate ID blockers, fresh image-key policy, required recovery components, and actual newline rendering.
- Latest code head at this ledger entry: 28eecf9603347281c32d2bd8eded383c2ce7b3f5. CI run #482 static/QA tests completed successfully, including the new restore-plan tests; Preview Worker health/auth was still running at the time of the check. Confirm all four jobs before describing the full run as passed.
- PR #37 remains draft and unmerged. Real Android download/file-picker testing, independent digest verification from an actual downloaded file, and implementation/fault-testing of the restore journal remain outstanding.


### 2026-11-29 — Journaled restore coordinator core

- Added `restore-engine-core.js` as a browser-independent, adapter-driven replace-only restore coordinator. It is not wired into either page and does not write user data by itself.
- Protocol: validate and reject duplicate IDs; quota preflight; persist full old-state snapshot and verify read-back; write `prepared` then `applying` journal; replace images through a single adapter transaction; set exact profile/episode raw values; verify target; mark `committed`; clean up.
- Failure after journal persistence invokes compensating rollback. Rollback restores image rows including original keys, restores exact localStorage raw values, verifies the entire snapshot, and only then clears the journal. Unverified rollback retains `recovery-required`; a pending journal blocks a new restore. Startup recovery rolls back interrupted states and finalizes committed state.
- Added core tests for commit, localStorage write failure, rollback success/failure, snapshot corruption, quota preflight, duplicate episode/image source IDs, pending-journal block, interrupted recovery, and committed cleanup.
- Initial CI run exposed that duplicate-ID validation was not yet called by the coordinator; fixed before the latest branch head. The newest workflow run at head `2a2f80542373dcca3785c29dc8bb8abae831267f` reported all four jobs completed successfully; confirm workflow run completion/conclusion before claiming the entire suite is green.
- Integration gaps remain explicit: no IndexedDB recovery database adapter, no script inclusion/startup gate on Producer or Dashboard, no cross-tab lock, no browser quota implementation, and no real browser crash/fault-injection test. No restore execution button was added. PR #37 remains draft/unmerged.


### 2026-11-29 — Exclusive-operation guard and CI confirmation

- The restore coordinator now requires an explicit `lock.runExclusive` adapter method and runs both restore and startup recovery under that exclusive section. The future browser adapter must use a cross-tab lock (Web Locks API) and fail closed if it cannot obtain one.
- Latest CI run #512 for code head `ef6d609f5725a14a0371c82574708e03da3dd6b7` completed successfully across all four jobs: static/QA (including restore-engine core tests), Preview Worker health/auth, Production Worker health/auth, and Cloudflare secret-binding name audit.
- The current branch advanced after the CI run through documentation-only commits; the next CI run must be checked after any further edits. PR #37 remains draft and unmerged.
- No browser persistence adapter, page startup recovery gate, cross-tab browser lock implementation, or user-facing restore control has been added yet. The tested coordinator is not connected to real user data.


### 2026-11-29 — Browser recovery adapter, startup gate, and fault tests

- Added `restore-browser-adapter.js` with a separate IndexedDB recovery database, out-of-line auto-increment snapshot keys, a singleton journal, full snapshot read-back, atomic image replacement/rollback transactions, exact localStorage raw-value writes, quota headroom preflight, and Web Locks fail-closed behavior.
- Adapter tests uncovered a real snapshot schema issue: an inline auto-increment keyPath injected an `id` field into the snapshot and would break exact read-back verification. Switched to out-of-line keys and added a regression test.
- Added deterministic IndexedDB adapter tests for journal lifecycle, snapshot integrity, fresh image keys, rollback, quota/lock failures, and aborted replacement transactions preserving the prior image library.
- Added adapter-level interrupted-startup test: seed an `applying` journal, simulate partial image/profile/episode writes, call the real coordinator recovery path, and verify exact prior state plus journal cleanup. Added committed-journal finalization test to prove committed data is not rolled back.
- Added `restore-startup-gate.js` as the first script in both Dashboard and Producer, before application scripts. It makes the page inert during journal recovery, releases on clean/committed states, reloads after verified rollback, and remains blocked with retry if recovery fails.
- Added startup tests for clean startup, committed cleanup, rollback/reload, fail-closed/retry, and script ordering on both pages.
- CI runs #550/#551 passed all four jobs at code head `81acfa6ea37f1f7b84fa34d0d35fef9443e64d7c`; runs #552/#553 passed all four at docs head `836476168e73475aa40414be378d93e491edc3df`; runs #554/#555 passed all four at adapter recovery test head `14081385db34950a9b8d767fcb5aec271203275e`.
- Latest docs head `cb488bd99825e89fb6be88b804d126a3f0904ec8` is undergoing CI #556/#557; confirm both before claiming that head green.
- **Still not implemented:** no restore/import execution UI can create a new journal from a selected backup. The startup recovery path is wired but can only process a journal created by the future restore action or test harness. Real Android Chrome transaction/quota tests, actual browser interruption tests, cross-device restore, and final restore acceptance remain outstanding. No live user data was modified. PR #37 remains draft/unmerged.


### 2026-11-29 — Startup execution audit and current restore boundary

- Re-checked PR #37 head `74bdd26bccba5d48c38f66aaaa26ec3bc5f63366`: PR remains open, draft, unmerged, and GitHub reports mergeable. Current code-head workflow run #565 (`46250613059`) completed successfully; all four jobs passed: static/QA, Preview Worker health/auth, Production Worker health/auth (read-only), and Cloudflare secret-binding name audit.
- Audited `restore-startup-gate.js`, `restore-browser-adapter.js`, both page script orders, and the startup call sites. The gate is first among page scripts and makes the body inert while asynchronous recovery runs, but it does not suspend JavaScript execution. Dashboard initial rendering and Producer's automatic image restore are read-only with respect to restore-managed data; Producer initialization also writes/migrates only the separate `lunaAiEndpoint` setting. No startup write to `lunaCharacterProfile`, `lunaEpisodes`, or the image store was found in the inspected paths.
- Important remaining integration risk: an already-open tab's ordinary profile/episode/image writes do not acquire the coordinator's Web Lock. Before enabling any restore/import UI, all restore-managed writes across tabs must participate in shared cross-tab exclusion, and app initialization must be explicitly held behind recovery completion rather than relying only on body inertness.
- Web Locks and StorageManager quota estimate are fail-closed requirements in the current adapter. A browser lacking either capability will not be allowed through the startup gate.
- No restore execution UI exists; users cannot initiate a journaled import from the selected backup yet. Automated IndexedDB coverage still uses a deterministic shim, not real Android Chrome. Actual browser download/selection, real IndexedDB transaction/quota behavior, interruption/recovery on device, and cross-device restore remain unverified. No live user data was modified.
- PR #37 remains draft/unmerged; do not merge or enable destructive restore until cross-tab write coordination, startup barrier, real-browser acceptance, and downloaded-file digest verification are complete.


### 2026-11-29 — Web Locks compatibility correction

- Audited the startup gate and found that browsers without Web Locks were blocked even when no recovery journal existed.
- Added a read-only startup journal probe for that case: no journal permits clean startup; a present journal keeps the page blocked because recovery cannot safely run without cross-tab exclusion.
- Added regression tests for both branches. This does not enable restore or recovery in browsers without Web Locks.
- Commits: adapter `676f9eb0749544e2842e0b9001df187f41d23f60`, startup gate `4c4d6b1224b579a12acf6d7fcbe089aac84bfd51`, tests `621ca44cc3700ca504b9ff7bbea8efddb65f4814`.
- The latest head has no reported GitHub Actions run yet; do not mark CI green until a run is observed. PR #37 remains open, draft, and unmerged.


### 2026-11-29 — Hard startup barrier and shared managed-write lock

- Corrected a critical startup race: the gate now exposes `window.LunaRestoreStartupReady`; both Dashboard and Producer run their application initialization inside one async bootstrap and await a `ready` recovery result before reading managed state. A blocked/reload-required result does not initialize the app.
- Added adapter `withAppWrite(callback)`, using the same exclusive `luna-restore-operation-v1` Web Lock as restore/recovery. Routed Producer profile save/reset, Producer episode save, Dashboard episode save/reset, and IndexedDB image-library writes through this lock. Dashboard episode IDs are computed from current storage inside the lock.
- Extended regression tests to check the awaited boot barrier, each managed write path, shared lock name/mode, and ordinary-write behavior when Web Locks are unavailable (restore remains disabled in that case).
- GitHub Actions run #594 exposed an outdated workflow assertion expecting at least five inline scripts after the intentional consolidation to one gated script. Updated the workflow assertion; the next run is #596 and was queued at this checkpoint. Do not claim the current head green until all four jobs finish successfully.
- The previous known green run #576 was for older commit `d3efe89a60bed061da994f72c511c33eca39741b`; it does not validate these new changes.
- PR #37 remains open, draft, and unmerged. Main was not changed. No restore/import UI exists; no live user data was modified.
- Remaining: verify CI; add stale-tab/version handshake before future restore activation; run real browser/Android download, digest, IndexedDB transaction/quota and interruption tests; verify recovery across a separate browser profile/device. Do not enable destructive restore or merge yet.

### 2026-11-29 — Startup barrier and write-lock CI verification

- Current tested code head: `878e84bfb14e4b5fea13cf36e0188a84896043c2`.
- GitHub Actions run #613 (`46257772927`) passed all four jobs: static/QA, Preview Worker health/auth, Production Worker health/auth (read-only), and Cloudflare secret-binding name audit. Duplicate run #612 on the same head also passed all four jobs.
- Static/QA explicitly passed Producer inline-script parsing, screenplay/voice synchronization, visual-QA parser, Wan pre-QA locks, full backup exporter/integrity, non-destructive restore preview, restore core/adapter, and startup-gate tests including hard boot barrier and managed-write coordination.
- Two intermediate CI failures were harness mismatches caused by consolidating app scripts behind the startup barrier and making the exporter await startup. The Producer was split into a gated app bootstrap plus a separately testable gated exporter, and the exporter test now awaits the ready promise. The green runs validate these corrections.
- PR #37 remains open, draft, unmerged; main unchanged. No restore/import UI exists, no live user data was modified. Real Android/browser backup download and restore tests remain outstanding.

### 2026-11-30 — Stale-build isolation gate for backup restore

- Re-audited PR #37's restore adapter, startup gate, and app write paths. Current-build managed writes use the shared Web Lock and both pages await the startup recovery barrier.
- Confirmed the remaining boundary is older already-open tabs: pre-update code cannot be assumed to participate in the Web Lock, BroadcastChannel, version handshake, or reload request. A page cannot reliably enumerate and forcibly terminate all same-origin tabs.
- Documented a hard no-go decision: do not activate restore against current legacy localStorage/IndexedDB keys while stale-build writes can still race.
- Proposed a future versioned canonical storage generation that old builds cannot mutate, with a verified generation switch and complete call-site migration. This remains design-only; no storage migration, restore UI, production deployment, or user-data write was performed.
- Required follow-up tests: old-build writes isolated from the active generation; suspended/resumed tabs; interrupted migration and rollback; real multi-tab Android Chrome acceptance. PR #37 remains draft/unmerged.

### 2026-11-30 — Restore-managed storage call-site inventory

- Audited the current PR branch's Dashboard, Producer, browser restore adapter, startup gate, and backup preview for localStorage and IndexedDB access.
- Restore-managed data is limited to `lunaCharacterProfile`, `lunaEpisodes`, and IndexedDB `luna-image-library/images`. Current Producer/Dashboard managed writes use `withAppWrite`; managed bootstrap reads follow the awaited startup barrier; backup/export preview paths read the same data.
- Classified adjacent keys separately: `lunaAiEndpoint` (connection setting), `lunaDiagnostics` and `lunaVoiceDiagnostics` (diagnostic logs), and `sessionStorage.lunaAccessToken` (per-tab session credential). These are not in the current restore payload; token must never enter an export or migration snapshot.
- Documented that the inventory is a source audit, not proof of exhaustive runtime behavior or stale-tab isolation. No runtime code or user data was changed.

### 2026-11-30 — Versioned-generation and late-write containment design

- Added a design-only architecture for isolating the active LUNA profile, episode, and image stores in a new versioned generation that legacy builds never address.
- Critical correction: namespace isolation protects active data but cannot stop an old suspended tab from writing to legacy keys after migration. A single post-cutover scan cannot prove quiescence.
- Required policy: preserve legacy stores indefinitely; fingerprint the migration baseline; re-scan on startup and safe lifecycle checkpoints; surface changed legacy data as quarantined late writes; reconcile only through a read-only comparison and explicit user choice; never silently overwrite active-generation data.
- Specified a verified populate/read-back/activation sequence, exclusive-lock compare-and-set cutover, recovery behavior, and acceptance tests for stale tabs, late writes, conflicting edits, quota failures, and crashes on Android Chrome.
- This is documentation/design only. No runtime keys, database names, migration, activation pointer, restore UI, deployment, or user data were changed. PR #37 remains draft and unmerged; restore remains disabled.

### 2026-11-30 — Durable late-write observation protocol

- Expanded the versioned-storage design into an explicit observe → stage → reconcile → acknowledge protocol.
- The observation ledger belongs in the new generation's metadata/recovery store, not legacy keys. A legacy baseline advances only after pending deltas are durably staged and read-back verified.
- Defined per-record fingerprints for profile/episodes/images, deletion tombstones, two-pass stability checks, bounded image scanning, and fail-closed behavior on unreadable sources or quota/read-back failures.
- Documented the hard limit honestly: localStorage and IndexedDB do not provide one atomic cross-store snapshot; an old tab can write immediately after a scan, and overwritten intermediate edits cannot be recovered if they no longer exist when observed.
- Added acceptance cases for interrupted staging, unstable scans, late writes, delete conflicts, token/endpoint/diagnostic exclusion, and preserving pending deltas across reload.
- Design/documentation only. No scanner, ledger, migration, reconciliation UI, restore control, deployment, or user-data mutation was added. PR #37 remains draft/unmerged.

