# LUNA Project Ledger — Single Source of Truth

> Purpose: prevent lost decisions, repeated work, accidental use of rejected assets, and restarting from the wrong checkpoint.
> Status: initialized on 2026-11-25. This ledger is the project control document. It is not a claim that every historical asset or decision has already been recovered.

## 2026-12-26 — Experimental portrait QA

LUNA approved source remains unchanged; LEO provisional. Two experimental LUNA portraits failed to establish identity-preserving neutral-pose derivatives. Neither is approved for production. See `docs/SESSION_LOG/2026-12-26.md` for evidence and next action: actual source-image-conditioned editing, then visual QA and user approval. No video, paid usage or deployment.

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
- Canonical visual reference: APPROVED — `1000339405.webp` (Library file ID `file_0000000001bc8210801e6d127500a0ba`; SHA-256 `839866a267a4c9992f7d325b769da4fd92bed52c472ec029a15a2b3ffda1a9ec`). User explicitly reconfirmed on 2026-12-21 that this is the previously created and approved LUNA image.
- Historical text description found in a Producer draft: 27-year-old elegant European woman, long glossy chestnut-brown hair, hazel eyes, refined natural facial features, realistic skin texture, graceful natural proportions, understated luxury styling.
- This text is not proof of the final approved design.
- Several old café portraits in the Library show a hand resting against the cheek. They were considered unsuitable for an initial motion test because the hand is too close to the face. They are NOT approved canonical references.
- Do not use old café portraits, unrelated web images, or assistant-selected archive images as LUNA's canonical identity.
- Current action: build and validate the versioned identity pack from the approved original; do not request the image again.

### LEO
- Current saved candidate: `LEO_candidate_2026-12-21.png` (Library file ID `file_00000000743081f4a612b9e0ead30eb6`; SHA-256 `9a0473ef278b77cada85747e2cca72a941ae549689606bcbb1faac44cbe8fd54`). User said “بد نیست فعلا همین و سیو کن” on 2026-12-21. This authorizes saving it as a provisional candidate, NOT final identity approval.
- Candidate appearance: adult man with thick dark wavy hair, expressive brows, light hazel/green-appearing eyes, neatly trimmed short beard and moustache, warm broad smile, black open-collar shirt and silver watch; upscale outdoor café setting.
- Status remains UNVERIFIED / PROVISIONAL CANDIDATE. Do not label it APPROVED or use it as the final canonical identity until the user explicitly approves the exact saved image.
- Historical text description found in a Producer draft: 29-year-old elegant European man, neatly styled dark-brown hair, warm brown eyes, subtle natural stubble, realistic skin texture, athletic but natural proportions, tailored quiet-luxury clothing. This text is not proof of final design.
- Earlier archive portraits remain historical UNVERIFIED candidates and must not silently replace this newly saved candidate.
- Next action: use this exact candidate as the visual continuity reference for controlled refinements only; preserve its original unchanged and keep identity approval separate from temporary save.

### Approval record
Historical note: this section was initially written before the 2026-12-21 approval correction. Current authoritative status is the table below: LUNA is APPROVED; LEO remains UNVERIFIED.

| Character | Exact asset/version | Status | Approval evidence |
|---|---|---|---|
| LUNA | `1000339405.webp` / `file_0000000001bc8210801e6d127500a0ba` | APPROVED | User: “اون عکسی که فرستادم عکسیه که قبلا برای لونادرست کردیم و تایید شد” (2026-12-21); reaffirmed “بله” (2026-12-21). |
| LEO | `LEO_candidate_2026-12-21.png` / `file_00000000743081f4a612b9e0ead30eb6` | UNVERIFIED / PROVISIONAL CANDIDATE | User authorized temporary save on 2026-12-21; not final approval |

## 4. Production pipeline status
| Stage | Status | Evidence / next action |
|---|---|---|
| Original character concept recovery | IN PROGRESS | Search prior project conversations and Library chronologically |
| Final LUNA reference approval | COMPLETE | Approved original recovered and identified: `1000339405.webp`; source hash recorded in `docs/ASSET_REGISTRY.md` |
| Saved LEO provisional candidate | COMPLETE | Exact saved file, Library ID and SHA-256 recorded; final approval and identity-pack validation remain BLOCKED |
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
- Current working branch for the 2026-12-21 identity recovery and team report: `recovery/dec21-user-supplied-character-reference` (PR #65; open Draft). Earlier branch name above is historical only.
- Main branch was not modified when this ledger was initialized.

## 6. Session checkpoint
### 2026-12-21 — LEO provisional candidate and team review
- User asked to save the smiling/playful face-3 LEO revision “for now”. The exact source is recorded in the Asset Registry with Library ID and SHA-256.
- Status is UNVERIFIED / PROVISIONAL CANDIDATE, not canonical approval. Do not generate production video from it.
- A role-based management review was added at `docs/TEAM_REPORTS/2026-12-21-management-review.md`; named seats are not autonomous background agents.
- PR #65 remains open and Draft. No merge, deployment, paid usage, or video generation.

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
- No candidate was promoted to APPROVED. LUNA's canonical visual reference is APPROVED as of 2026-12-21; LEO's canonical visual reference remains UNVERIFIED.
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
- LUNA canonical image is APPROVED as of 2026-12-21; LEO remains UNVERIFIED. The 2026-11-19 candidate images and comparison collage remain unapproved; the 2026-10-25 LUNA & ALEX composite is not a LEO reference.
- The exact next production-preparation task is to assemble a small, separately labeled candidate review set from recoverable Library assets and map each candidate to its exact prior feedback. Do not create new portraits or start image-to-video until the reference identity is explicitly approved.
- Once both reference packs are approved, begin with the smallest controlled video comparison described in docs/CHARACTER_REALISM_QA_PROTOCOL.md; no paid request without explicit approval and a hard budget ceiling.

### Next actions (ordered)
1. Reconcile PR #37 with current main without losing its six-file backup-export work; retain draft status until real-browser verification is complete.
2. Recover exact LUNA/LEO candidate-to-feedback mapping and prepare the review set; keep all candidates non-canonical until explicit approval.
3. Continue only after the real mobile download test or character-reference evidence is available; do not claim either as complete based on CI or documentation.


## 16. Permanent team and continuity reset — 2026-12-21

### Authoritative team registry
- Added docs/TEAM_ROSTER.md: 23 stable specialist seats with names, personas, mandates, deliverables, authority boundaries and escalation rules.
- The roster preserves the previously agreed structure: Control Tower (7), Creative Production (8), Engineering/Integrity/Recovery (8), including AXEL as CTO-OPS.
- These are persistent role definitions. They are not represented as 23 autonomous background agents; runtime automation must be separately configured and verified.

### Automated continuity guard\n- Added .github/workflows/project-memory-guard.yml. It validates required records, exactly 23 roster entries, existence of dated session logs, protocol start/end rules, and ledger/README links on PRs and main pushes.\n- This is a repository-record integrity check, not an autonomous agent or a guarantee that a human/assistant updated every fact correctly.\n\n### Mandatory continuity protocol
- Added docs/PROJECT_MEMORY_PROTOCOL.md.
- Every session must read the latest ledger and session log, inspect current repository/PR/CI state, avoid repeating completed investigations, assign owner/reviewer/decision owner, and record evidence before stopping.
- Every session must add a dated record under docs/SESSION_LOG/.
- No paid generation, destructive deletion, production deployment, secret changes or canonical identity promotion without the required user authorization.
- No task is VERIFIED without evidence matching its acceptance criteria.

### Session evidence
- Session record: docs/SESSION_LOG/2026-12-21.md.
- Working branch: ops/persistent-project-memory-team-v1.
- Starting main commit: cba4a208c3298739d6950c72edf93948713c99d7.
- Current canonical status: LUNA APPROVED (`1000339405.webp`); LEO UNVERIFIED. Do not generate LEO-dependent production media against a guessed reference.
- The known browser-local Studio persistence gap remains open; this documentation does not implement central sync.
- No paid provider request, production deployment, asset deletion or Worker configuration change was made.

### Next checkpoint
1. Link the team registry and continuity protocol from README and open a reviewable PR.
2. Add an automated repository guard for required memory records and session checkpoint presence; do not claim background agents are active until a real runtime and verified run exist.
3. Reconcile open identity/QA/storage PRs against this current ledger before merging or deploying anything.
4. Resume the highest-priority product blocker: recover and explicitly approve exact LUNA and LEO canonical reference assets, then run a small, free-first, visually inspected motion test.



## 17. User-supplied reference recovery — 2026-12-21

- Located and visually inspected two exact Library uploads from the user's 2026-12-21 image-sharing sequence:
  - LUNA portrait candidate: `1000339405.webp`, Library file ID `file_0000000001bc8210801e6d127500a0ba`, SHA-256 `839866a267a4c9992f7d325b769da4fd92bed52c472ec029a15a2b3ffda1a9ec`.
  - Couple-frame candidate: `saved-image-file_0000000057088210b66d26ad0bb88ec0.jpg`, Library file ID `file_0000000057088210b66d26ad0bb88ec0`, SHA-256 `26f4052e05394f66202a8a03c7aee001b68eede44b9431b5c49e15fbd396535f`.
- Both source files were preserved and visually inspected; neither was modified or deleted.
- These are recorded as user-supplied UNVERIFIED candidates, not canonical approvals. The solo portrait is the strongest direct LUNA candidate located in this upload sequence; the couple frame may help recover the intended pair but does not independently settle the exact LEO mapping.
- No new face was generated. No provider, quota, paid service, Worker, or deployment was used.
- Current canonical LUNA/LEO references remain UNVERIFIED until exact user approval is recorded.
- Next: preserve these exact source files and their hashes; reconcile them against the user's intended LUNA/LEO identity mapping, then create versioned canonical identity packs only after explicit approval.


## 18. Approval correction — 2026-12-21

- Corrected the prior session's false UNVERIFIED classification for the LUNA portrait. The user clarified that `1000339405.webp` is the image previously created for LUNA and explicitly approved; the user reaffirmed this in the current exchange.
- LUNA canonical identity is APPROVED against the exact preserved Library file ID and SHA-256 recorded in `docs/ASSET_REGISTRY.md`.
- The separate couple-frame upload is still UNVERIFIED and is not assigned to LEO.
- No image was regenerated, edited, deleted, or replaced. No paid generation or deployment was performed.
- Next: build the versioned LUNA identity pack from this exact approved original; continue LEO recovery independently. Do not ask the user to resend the LUNA image.


## 19. LEO archive review — 2026-12-21 continuation

- Opened and visually inspected three exact Library files: `Leo on a Parisian Luxury Balcony.png` (file ID `file_00000000858c82109069993facf40c0d`), `Warm Lounge Portrait with City Views.png` (file ID `file_00000000288c8210811f20a2c7162a5e`), and `Elegant Portrait in a Luxurious Interior.png` (file ID `file_0000000023b08210ad32808058757ead`).
- All three are recorded as UNVERIFIED LEO candidates. The balcony and black-suit images have less face occlusion; the lounge portrait has a hand against the temple.
- Prior conversation retrieval found no exact user approval tied to any male image file. The user's requirement that LEO be more handsome/natural is not approval of a candidate.
- LEO remains UNVERIFIED. Do not infer approval from appearance, filename, date, or assistant judgement.
- LUNA remains APPROVED with identity pack v1.0 created at `docs/IDENTITY_PACKS/LUNA/v1.0.md`.
- Next: continue exact conversation-to-file lineage recovery and inspect remaining candidates; prepare a compact review only after candidate provenance is complete. No user re-upload is required.
- No image was edited/deleted/generated, no video or paid model call was run, and no deployment occurred.


### 2026-12-21 — LEO provisional candidate saved
- User selected the earlier Option 3 facial direction, requesting a more playful, smiling expression.
- A single close-up candidate was generated and the user said “بد نیست فعلا همین و سیو کن”. This is explicit permission to save the image as a provisional candidate only; it is not final approval of LEO identity.
- Exact saved Library file: `LEO_candidate_2026-12-21.png`; Library ID `file_00000000743081f4a612b9e0ead30eb6`; source conversation file ID `file_00000000209c81f4b4d933fc3a1a4761`; dimensions 1254×1254; SHA-256 `9a0473ef278b77cada85747e2cca72a941ae549689606bcbb1faac44cbe8fd54`.
- Preserve the exact source image unchanged. LEO remains UNVERIFIED / PROVISIONAL CANDIDATE; no official identity lock, video generation, or canonical promotion.


## 2026-12-21 — Team management review and LEO candidate checkpoint
- Role-based management review recorded at `docs/TEAM_REPORTS/2026-12-21-management-review.md`.
- 23 team seats are registered roles, not autonomous background agents. This session produced an evidence-based coordinated review, not independent agent executions.
- LEO candidate saved as `LEO_candidate_2026-12-21.png` (Library ID `file_00000000743081f4a612b9e0ead30eb6`; SHA-256 `9a0473ef278b77cada85747e2cca72a941ae549689606bcbb1faac44cbe8fd54`). Status remains UNVERIFIED / PROVISIONAL; user authorized temporary saving, not final canonical approval.
- PR #65 was open and Draft at inspection; mergeable=true. Before the report commit, Actions on head `af36a47d21acb59e15e2a3d1c865fc563f5f18da` passed: project-memory guard #19 and PR quality gates #1645. The report itself adds a documentation-only commit, so these results are not claimed for the newer head.
- No video generation, paid provider request, merge, deployment, or destructive asset action was performed.
- Next action: update PR #65 description to include the saved provisional candidate, then reconcile overlapping open Draft PRs and audit stale LEO status text before any merge decision.
