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


## 17. Focused LUNA/LEO candidate review — 2026-11-30

- Recovered exact 2026-11-19 user feedback: both faces then shown were rejected at 08:24:23 UTC; the later LEO image was described as “not bad” but not approved; the LUNA candidate was rejected at 08:31:42; dark hair and light eyes were requested as an experiment at 08:33:15. Exact image-to-message mapping is still not proven.
- Re-opened the two original 2026-11-19 couple PNGs and the six-panel portrait sheet from Library. Candidate Glamorous Couple in Warm Luxury.png visibly has darker brown hair and light blue/grey-looking eyes, so it is the closest visual match to the requested LUNA experiment; this is not proof that it was generated from that request or approved.
- Luxury Couple Portrait.png is retained only as a nearby comparison. The six-panel sheet remains comparison-only and its female full-body panel conflicts with the natural-proportion requirement.
- Recorded direct observations and strict production exclusions in docs/ASSET_REGISTRY.md. No candidate was promoted to APPROVED; no AI image/video generation or quota use occurred.
- PR #37 current head a72c8e27eae6aa41b5abd3c66188c11dd1215b74 passed quality-gates run #616 (46257819531), all four jobs. This validates automated checks only; real Android browser backup export/digest and restore tests remain outstanding. PR #37 remains draft and unmerged.
- Next: prepare separate LUNA and LEO neutral multi-angle/full-body reference candidates, with explicit user approval for each; keep image-to-video blocked until then.


## 18. Preview registry isolation and CI verification — 2026-11-30

- Added `docs/PREVIEW_REGISTRY_ISOLATION_2026-11-30.md`, a dedicated Preview-only KV setup plan; no KV namespace, binding, secret, or Production setting was created or changed.
- Added `tests/preview-registry-isolation.test.cjs` and PR-only workflow `.github/workflows/luna-preview-registry-isolation.yml`. The guard verifies the registry binding is absent from both top-level Production config and Preview config until a dedicated Preview namespace is provisioned and reviewed.
- Extended `tests/worker-character-reference-registry.test.cjs` to verify an empty but configured registry returns HTTP 423, reports registry configured, does not verify a reference, and never starts generation.
- At the initial checkpoint, quality-gates run #669 (`46374575270`) and Preview isolation run #3 (`46374575166`) passed on earlier commit `6f700234c6cbc3c4f43f73b4a768c9387894b871`.
- Exact-HEAD verification was completed on `9f43e57c1e7d10bdd89b78d0b61354106360c393`: quality-gates run #671 (`46374852801`) passed all four jobs, including Preview health/auth (dummy token only, no AI quota), Production read-only health/auth, secret-binding names-only audit, and static/QA safeguards.
- Exact-HEAD Preview isolation workflow run #5 (`46374852821`) passed.
- Cloudflare Workers Builds PR comment confirms successful build and deployment for exact commit `9f43e57` at 2026-11-30 07:36:34 UTC. Stable Preview URL: https://docs-luna-leo-candidate-review-2026-11-30-orange-firefly-6434.madahisaeid200.workers.dev ; immutable deployment URL: https://bb9212d3-orange-firefly-6434.madahisaeid200.workers.dev.
- Updated `docs/PREVIEW_REGISTRY_ISOLATION_2026-11-30.md` to replace the stale “exact HEAD not confirmed” note with the exact deployment and CI evidence.
- PR #42 remains OPEN, DRAFT, and unmerged. No AI image/video generation, provider call, retry, failover, or quota spend occurred. No KV namespace, binding, secret, Production setting, or manual Worker deployment was changed.
- Next: investigate whether a Cloudflare account-management connector/action is available for creating a dedicated Preview KV namespace. If unavailable, keep the Worker registry unbound and document the exact external prerequisite; do not guess a namespace ID or use Production resources. Generation budget gate stays closed.


## 19. Stronger Preview resource isolation guard — 2026-11-30

- Strengthened `tests/preview-registry-isolation.test.cjs` to assert that no top-level Production KV namespace binding exists, no Preview KV namespace binding exists before dedicated-resource verification, and no Preview AI binding is configured.
- The test also asserts the expected Production AI binding remains identifiable in the top-level config while the Preview block remains explicitly non-production.
- Updated `docs/PREVIEW_REGISTRY_ISOLATION_2026-11-30.md` to distinguish the last confirmed deployed Preview commit (`9f43e57`) from subsequent docs/test-only branch commits. The newer commit is not claimed to be deployed until Cloudflare confirms it.
- Latest branch commits for this hardening: `743f8868c3aa6e6807954156c7c9fd5fc3b95d3d` (test), followed by `83528dab5968731e97489a752a2c2acbc5215d65` (documentation).
- No Wrangler production or Preview resource configuration, KV namespace, secret, deployment, AI provider call, or generation quota was changed.
- Next: verify CI on the exact latest HEAD. If successful, inspect Cloudflare's Preview deployment status for that exact commit. Keep PR #42 OPEN/DRAFT and keep all image/video generation blocked.

## 20. Exact-HEAD verification and next gate — 2026-11-30

- Re-read the current PR #42 head from GitHub: `7e43802fd7f8aefff0e2a323367718c78f88db0b`; PR remains OPEN, DRAFT, and unmerged.
- Re-queried workflows associated with that exact head. Both `LUNA pull request quality gates` and `LUNA Preview registry isolation guard` completed successfully. This is automated source/test validation only; it is not a production deployment or a real media-generation test.
- Re-inspected the server-side visual-generation barrier. Image, source-linked image-edit, and image-to-video requests are rejected with HTTP 423 before provider execution. Even a registry-verified reference returns `GENERATION_BUDGET_AUTHORIZATION_REQUIRED`; `generationStarted` remains false.
- Re-inspected the current reference data: five LUNA candidates are recorded as non-approved, there are zero approval records and zero lineage records, and no LEO candidate exists. No exact candidate approval is inferred from prior positive feedback.
- Confirmed no Cloudflare account-management / KV namespace action is available in the connected tool set. Therefore no dedicated Preview KV namespace can be provisioned from this session. Do not bind Preview to Production KV, do not copy Production secrets, and do not guess a namespace ID.
- No image/video provider request, retry, failover, generation quota, Worker deployment, secret read/write, KV creation, or Production change occurred.
- **Current blockers:** (1) exact LUNA and LEO reference packs require explicit user approval and verifiable source lineage; (2) dedicated Preview-only registry KV must be provisioned and bound separately; (3) a one-shot generation budget gate and private output handling must be implemented and tested before any provider call.
- **Next engineering action:** keep generation closed; prepare a provider-independent, no-network budget-authorization contract/test suite that proves one explicit request allowance is consumed atomically and cannot be replayed. Do not wire it to a provider or enable generation in this milestone.

## 21. Offline one-shot budget contract — 2026-11-30

- Added `diagnostics/generation-budget-authorization.cjs`: a pure validator for one-shot budget records, exact reference/approval/lineage and operation/provider/model binding, expiry, positive estimated cost, and a hard cost ceiling.
- The contract requires an injected atomic claim and fails closed if it is missing, unavailable, conflicting, or already consumed. It rejects any budget where `max_requests` is not exactly 1.
- Added `tests/generation-budget-authorization.test.cjs` covering missing atomic storage, inactive/expired budgets, cost overflow, digest/provider mismatch, multi-use budgets, store failure, replay, and two concurrent claim attempts against an in-memory atomic mock.
- Added `docs/ONE_SHOT_GENERATION_BUDGET_CONTRACT_2026-11-30.md`. It explicitly prohibits implementing production check-and-consume with a KV read-then-write sequence; a durable atomic primitive (such as a Durable Object transaction) is required.
- Added the offline test to the PR quality-gate workflow. Exact-HEAD quality-gates run #680 (`46378349623`) passed all four jobs; Preview isolation run #14 (`46378349569`) also passed. The new offline budget test ran inside the static-and-QA job.
- This is a contract/test milestone only. The Worker still blocks visual generation with HTTP 423. No Durable Object, KV namespace/binding, provider integration, deployment, secret, or generation quota was changed.

## 22. Isolated Durable Object atomic claim — 2026-11-30

- Added `diagnostics/generation-budget-do.mjs`, an isolated Durable Object class with a single `POST /claim` route and no public budget-creation endpoint.
- The class performs stored-budget lookup, ACTIVE/revision/expiry/one-shot/cost checks, and exact character/candidate/digest/approval/lineage/operation/provider/model/request binding inside one `storage.transaction()`; it then marks the record CONSUMED and increments the revision in that same transaction.
- Replay, stale revision, concurrent claim, mismatch, expired budget, missing record, and storage failure fail closed. Success always returns `generationStarted:false`.
- Added `tests/generation-budget-do.test.mjs` using a serialized mock transaction to test single claim, replay, revision conflict, expiry, cost ceiling, digest mismatch, absent record, one-shot limit, endpoint behavior, and two concurrent claims.
- Added `docs/DURABLE_OBJECT_BUDGET_CLAIM_2026-11-30.md` and connected the test to PR CI.
- **Not wired or deployed:** no import/export from the production Worker, no Durable Object binding or Wrangler migration, no namespace, no provisioning/revocation route, no registry-to-budget integration, and no provider call. The mock test is not a substitute for real Cloudflare Preview concurrency/rollback testing.
- Official Cloudflare docs checked: SQLite-backed Durable Objects are recommended for new namespaces and support transactional storage; transaction closures provide atomic read-modify-write behavior. See Cloudflare Durable Objects storage docs.
- No Production or Preview settings, secrets, namespace, or quota were changed.


## 23. Budget validator clock documentation correction — 2026-11-30

- A code/documentation consistency audit found that the offline budget validator used `Date.now()` when no deterministic `options.now` was supplied, while its header and contract had said it performed no clock access.
- Corrected the validator comment and contract: no storage, network, provider, or secret access occurs; expiry validation uses the system clock by default, and tests can inject `options.now` for deterministic behavior.
- No executable logic or authorization behavior changed. The Durable Object remains isolated and unwired; visual generation remains blocked. No provider, quota, secret, namespace, or deployment was touched.
- Follow-up CI is expected on the updated PR head; its exact result must be checked before calling this documentation correction fully validated.


## 24. Atomic claim adapter alignment — 2026-11-30

- A cross-module contract audit found that the offline budget validator was passing only budget ID, revision, and request ID to its injected atomic claim, while the isolated Durable Object `POST /claim` deliberately requires the complete identity, approval, lineage, operation, provider, model, request, and estimated-cost bindings.
- Updated the validator to pass the exact complete claim payload expected by the Durable Object. The Durable Object remains responsible for re-checking every value against its stored budget inside the transaction; the validator's earlier checks are not trusted as the atomic boundary.
- Extended the offline test to assert the complete adapter payload exactly, and documented the contract.
- Previous exact-HEAD PR CI for `be319990224ede30a940fe0b3ed8807054d1dc6f` passed all four jobs. New changes are on the same open Draft PR and require a fresh exact-HEAD CI run.
- No Worker integration, Durable Object binding/namespace, provisioning route, provider call, generation, deployment, secret access, or quota spend occurred. Visual generation remains blocked.


## 25. Validator-to-Durable-Object integration test — 2026-11-30

- Added a direct mock integration test that invokes the actual offline budget validator and the actual `GenerationBudgetDO` class together against serialized mock storage.
- The test verifies the full claim payload is accepted by the Durable Object, the one-shot budget is consumed and revision incremented, and a replay is rejected. It explicitly asserts `generationStarted:false`.
- Added the integration test to the PR quality-gate workflow and documented its scope.
- This closes the previously discovered adapter-shape gap at source/test level; it does not prove real Cloudflare SQLite concurrency, rollback, namespace binding, or Worker integration.
- Exact-HEAD CI is pending for the new commits. No Worker integration, Cloudflare namespace/binding/migration, provisioning/revocation path, provider call, generation, deployment, secret access, or quota spend occurred. The Worker generation barrier remains in place.


## 26. End-to-end one-shot budget race test — 2026-11-30

- Extended the validator-to-Durable-Object adapter test to issue two concurrent authorization attempts through the actual validator and DO class against the same serialized mock record.
- The test asserts exactly one attempt consumes the allowance, the other is rejected, the stored revision advances exactly once, and neither path starts generation.
- Refactored the mock storage key to derive from its own record, avoiding a hidden dependency on the first fixture.
- This is still deterministic mock storage, not a live Cloudflare SQLite test. Exact-HEAD CI is pending.
- No Cloudflare binding/namespace, Worker route, provisioning path, provider call, generation, deployment, secret access, or quota spend occurred.


## 27. Exact-HEAD CI closure and budget administration contract — 2026-11-30

- Exact-HEAD quality-gates run #700 (`46388096078`) passed on `93bb76c7a8f8e51a8cb3d6a4380d16b6d9eeed57`.
- Exact-HEAD Preview registry isolation run #34 (`46388096022`) also passed on the same commit.
- Added `docs/GENERATION_BUDGET_PROVISIONING_CONTRACT_2026-11-30.md` defining a design-only, out-of-band, least-privilege budget provisioning and revocation contract. It explicitly forbids public creation/revocation routes, overwrite/replay, browser-trusted approvals, and any implication that a claimed budget starts generation.
- The contract specifies atomic claim-versus-revoke race behavior, immutable one-shot state transitions, audit requirements, exact registry bindings, dedicated Preview-only namespace deployment sequence, and acceptance tests.
- This is documentation only. No provisioning CLI, revocation implementation, namespace, binding, migration, Worker integration, deployment, provider request, generation, secret access, or quota spend was performed.
- PR #42 remains OPEN, DRAFT, and unmerged. Production and Preview configuration remain unchanged. All visual generation remains blocked.
- Next engineering gate: implement and test trusted provisioning/revocation out-of-band against a dedicated Preview-only SQLite Durable Object namespace; only then consider Worker integration. Character reference approval/lineage remains a separate prerequisite.


## 28. Offline budget provisioning and revocation validation — 2026-11-30

- Added `diagnostics/generation-budget-admin.cjs` with pure proposal validators for one-shot budget provisioning and ACTIVE-to-REVOKED transitions.
- Provision proposals require an explicit operator identity, exact registry-approved candidate/digest/approval/lineage tuple, allowlisted provider/model, unique budget and request IDs, short expiry, and policy-bounded positive cost. Unknown fields fail closed.
- Revocation proposals require ACTIVE state, exact expected revision, operator identity, and a bounded reason; the proposed record increments revision and records actor/time/reason.
- Added `tests/generation-budget-admin.test.cjs` for successful synthetic fixture proposals and negative cases: no actor, duplicate budget/request IDs, unapproved or mismatched candidate, missing evidence, provider/model not allowlisted, cost/expiry outside policy, unknown fields, stale revision, and consumed-state revocation.
- Connected the new test to the PR quality-gates workflow. Synthetic approval fixtures exist only inside tests; the real example registry remains with zero approvals and zero lineage, so it correctly cannot provision a real budget.
- **Boundary:** this is pure offline proposal validation only. It does not authenticate an operator, persist records, enforce concurrent uniqueness, write audit events, call Cloudflare, or authorize generation. Returned records/audits are proposals, not persisted facts. No public route was added.
- No namespace, binding, migration, Worker wiring, provider request, image/video generation, secret access, quota spend, Production change, or PR merge occurred.
- Next gate: exact-HEAD CI validation, then implement the trusted out-of-band persistence adapter only after a dedicated Preview-only SQLite Durable Object namespace and credentials are available. Character-reference approval and lineage remain separate prerequisites.



## 29. Instagram Content Intelligence Analyzer scope — 2026-11-30

- Added `docs/INSTAGRAM_CONTENT_INTELLIGENCE_ANALYZER_SCOPE_2026-11-30.md` to capture the requested Instagram analyzer as a future LUNA Studio / Episode Producer capability without diverting the active engineering sequence.
- Scope includes authorized insights ingestion, metric/data-quality validation, creative diagnostics, account-specific cohort comparison, story/format decision support, controlled experiments, and a post-publication learning loop.
- Reliability requirements explicitly distinguish FACT, CALCULATION, HYPOTHESIS, and RECOMMENDATION; preserve source/time/unit/scope; abstain on insufficient or incompatible data; never invent missing metrics or claim private Insights access without authorization.
- Recommendations may propose alternate hooks, pacing, duration, format, or story edits, but require human approval and cannot bypass canonical identity, visual reference, budget, generation, or publishing gates.
- Delivery is phased: metric contract, offline deterministic analyzer, authorized export ingestion, optional official account connection, Producer integration, experiment tracking, then optional trend intelligence.
- This is a product-scope document only. No Instagram account/API connection, data import, scraping, Producer UI, Worker, or publishing behavior was changed.
- Exact-HEAD CI for `e68969326cce99ee6313d3b8f29876a2e2e0120d`: Preview isolation run #46391811697 and PR quality-gates run #46391811759 both completed successfully. PR #42 remains OPEN and DRAFT; no merge or deployment.


## 30. Strict one-shot claim input boundary — 2026-11-30

- Tightened `GenerationBudgetDO.claim()` to reject every unknown input property before reading or transacting against budget storage. The accepted request shape is now explicitly allowlisted.
- Extended offline tests to reject an unexpected administrative flag and assert that HTTP `/provision` and `/revoke` paths remain unavailable (404); the only exposed POST route remains `/claim`.
- This is defense-in-depth for the claim boundary, not administrative provisioning. No operator authentication, persistence adapter, Cloudflare namespace/binding, Worker wiring, provider call, generation, secret access, or deployment was added.
- Exact-HEAD CI is required for this change; mock-storage tests do not establish live Cloudflare behavior.



## 30. Strict budget revocation proposal validation — 2026-11-30

- Security review found that the offline revocation proposal validator accepted unknown request properties and did not validate the current budget identifier/revision before constructing a proposed transition.
- Hardened revocation validation to require an exact request schema, a syntactically valid budget ID, a positive integer current revision, ACTIVE state, exact expected revision, bounded actor/reason, and a valid representable validation clock.
- Actor and reason are trimmed before entering the proposed record/audit envelope. Added negative tests for unknown fields, malformed current records, invalid revision, whitespace normalization, and invalid clock.
- Updated the validation boundary document. This remains proposal-only: no authentication, persistence, compare-and-swap commit, Cloudflare namespace/binding, Worker integration, provider call, or generation was added.
- Exact-HEAD quality gates run #46395402277 and Preview isolation run #46395402211 passed on `0790d9c4886051c77625e97445d7d5477b15d41a`.
- PR #42 remains OPEN and DRAFT. No merge, Production/Preview deployment, secret access, or quota spend occurred.


## 31. Strict stored budget record validation — 2026-11-30

- Hardened `GenerationBudgetDO.claim()` to validate the complete persisted budget record against exact ACTIVE/CONSUMED schemas before relying on it. Unknown persisted fields, malformed IDs/digest/operation, invalid provider/model/request metadata, malformed timestamps, invalid cost, or missing creator metadata fail closed.
- Extended mock transaction tests to cover unexpected persisted properties and blank creator metadata, while preserving consumed-record replay rejection.
- Changes are isolated to the draft PR branch. This is not live Cloudflare validation and adds no provisioning/authentication path, namespace, binding, Worker integration, provider call, generation, secret access, quota use, deployment, or merge.
- Exact-head CI must pass before this checkpoint is considered validated.


## 32. Atomic budget consumption audit — 2026-11-30

- Successful one-shot claims now persist the CONSUMED state and a structured audit event in the same Durable Object transaction. The event binds previous/new revision, request, character/reference/approval/lineage, operation, provider/model, cost estimate, and server timestamp; no secrets are included.
- Extended DO and adapter mock-storage tests to verify exactly one audit event accompanies the single winning concurrent claim. Transaction failure remains fail-closed; generation is never started.
- This is implementation plus mock transaction coverage only. No real Cloudflare SQLite namespace, provisioning/revocation authority, Worker wiring, provider call, quota use, deployment, or merge has occurred.
- Exact-head CI validation is required before this checkpoint is accepted.


## 33. Atomic audit rollback test — 2026-11-30

- Added a failure-injection test that throws on the audit-event write after the budget-state write has been staged. The mock transaction must commit neither write: budget remains ACTIVE, audit row is absent, response is fail-closed, and generation remains false.
- This extends mock coverage only; it does not substitute for testing Cloudflare SQLite transaction rollback in a dedicated Preview namespace.


## 34. Revoked budget terminal-record validation — 2026-11-30

- Durable Object stored-record validation now has distinct exact schemas for ACTIVE, CONSUMED, and REVOKED states. REVOKED requires valid revocation timestamp, nonblank bounded actor, and nonblank bounded reason.
- A valid REVOKED record is recognized as terminal/inactive and cannot be claimed; malformed revocation metadata fails closed as a stored-record integrity error.
- Added tests for valid revoked records and malformed revocation metadata. This does not implement persistent revocation, authentication, Cloudflare namespace wiring, or deployment.


## 35. Budget administration input and record hardening — 2026-11-30

- Hardened pure budget provisioning validation against JavaScript type coercion: IDs, candidate identifiers, SHA-256, character, operation, provider/model, and expiry must be correctly typed primitive values.
- Revocation now accepts only a complete, exact-schema ACTIVE budget record; unknown persisted properties, coercible/non-string identifiers, malformed digest, dates, cost, and creator metadata are rejected before a revocation proposal is formed.
- Added negative tests for numeric/object-coercible provisioning values and malformed/extra-field current records.
- This remains an offline validator. Actor authentication, persistent writes, CAS enforcement, durable audit, namespace wiring, and live Preview tests remain unimplemented.


## 36. CI failure diagnosis and correction — 2026-11-30

- The first strict-record hardening CI run exposed a test-order contract mismatch: revocation of a CONSUMED record was reported as malformed ACTIVE schema instead of the more precise terminal-state denial.
- Corrected revocation validation to reject non-ACTIVE states explicitly before validating the exact ACTIVE schema. This preserves fail-closed behavior while making consumed/revoked terminal states deterministic.
- The correction is queued for exact-head CI verification; no deployment or merge.


## 37. Preview admin identity boundary adapter — 2026-11-30

- Added `diagnostics/preview-admin-access.cjs`, a fail-closed adapter that accepts only a Cloudflare platform Access context exposing `getIdentity()`, requires an explicit email allowlist, and derives the audit actor from the returned identity rather than a browser-supplied actor field.
- Added negative tests for missing Access context, missing/invalid allowlist, non-allowlisted identity, malformed identity, and identity lookup failure; added the test to PR quality gates.
- Exact-head CI and Preview isolation passed on `ac11222ef5559e45c7c5a994e0138da89b3c3656`. Tests mock `ctx.access`; no live Cloudflare Access app or Worker wiring exists. This is not yet operational authentication.

## 38. Instagram Content Intelligence Analyzer research brief — 2026-11-30

- Added `docs/INSTAGRAM_CONTENT_INTELLIGENCE_ANALYZER_SPEC_2026-11-30.md` defining offline creative preflight, evidence-provenanced metric ingestion, confidence policy, learning loop, privacy controls, and phased delivery.
- Official Meta documentation confirms Insights endpoints for Instagram Professional account/media objects, account and media metric families, access-token/permission requirements, App Review/Advanced Access constraints, and ownership/field limitations.
- The spec explicitly prevents treating missing metrics as zero, promising unavailable retention/watch-time data, or claiming access to competitor private analytics. No Meta app, OAuth token, Instagram account connection, data fetch, scraping, or publication action was created.
- This is a product/architecture specification only; no Instagram analyzer UI or connector has been implemented yet.


## 39. Instagram metric provenance validator — 2026-11-30

- Added `diagnostics/instagram-metric-observation.cjs` and offline tests for strict metric schema, source/quality compatibility, timestamps, units/period metadata, and derived confidence.
- Missing/permission-denied/unavailable values must remain `null`; a missing metric cannot be converted to zero. Callers cannot supply their own confidence label. Model estimates and manual entries remain LOW; estimated Meta values and verified owner exports are capped at MEDIUM; only directly observed Meta API values can be HIGH.
- Added the test to PR quality gates. This is an offline data-contract validator only: no Meta app, token, account connection, API request, scraping, or UI integration.


## 40. Instagram metric test harness correction and exact-head CI — 2026-11-30

- The first quality-gate run after adding the metric observation test exposed a test-harness defect, not a metric-contract failure: a synchronous IIFE was followed by an asynchronous `.catch()` chain, causing a TypeError after all assertions had passed.
- Corrected the test harness to use a plain synchronous IIFE. The full test output showed the metric provenance assertions themselves passed before the harness error.
- Re-ran exact-head CI on `e0dc5cd77416d3ef185ceeeb3f36d9c567032910`: quality gates run #46401792514 and Preview isolation run #46401792510 both passed. The quality workflow confirms the Preview admin identity and Instagram metric provenance tests passed along with existing character, budget, Worker, Producer, and episode safeguards.
- No merge, Production/Preview deployment, secret access, provider request, generation, Instagram connection, or quota spend occurred.


## 41. Deterministic creative preflight v1 — 2026-11-30

- Added `diagnostics/creative-preflight.cjs`: offline deterministic checks for hook length, explicit conflict, scene pacing, ending payoff, repeated scene beats, visual brief specificity, and identity-lock confirmation.
- Enforces a strict brief schema, 2–20 valid scene records, integer duration bounds, and reconciliation of scene seconds against total duration.
- Returns weighted checklist scores, findings, and revision suggestions. Labels evidence scope as deterministic checklist only; explicitly does not predict Instagram performance and always returns `generation_authorized: false`.
- Missing identity confirmation is a blocker in the editorial readiness report. This is not a trusted security control and cannot bypass the canonical reference registry or Worker generation gate.
- Added offline tests and the test to PR quality gates; documented the contract and limitations in `docs/CREATIVE_PREFLIGHT_CONTRACT_2026-11-30.md`.
- No Producer UI wiring, model call, Instagram API, storage write, media generation, provider call, quota spend, deployment, or merge has occurred in this step. Exact-head CI is pending.


## 42. Creative preflight fixture correction and exact-head CI — 2026-11-30

- The first creative-preflight CI run exposed a test fixture issue: the modified scene duration differed from the episode total by only two seconds, which was intentionally within the analyzer's documented reconciliation tolerance. The analyzer correctly accepted it; the test incorrectly expected a mismatch.
- Corrected the negative fixture to exceed the documented tolerance. No production logic was weakened or changed to satisfy the test.
- Exact-head checks on `5f6cb7c79734719aba3812ecb0207fbd0a7deb91`: quality gates run #46404682422 and Preview isolation run #46404682261 both passed. All static/QA tests and read-only Worker health/auth plus secret-name audit jobs passed.
- PR #42 remains open/draft. No merge, deployment, model/provider call, Instagram connection, or media generation occurred.


## 43. Producer creative preflight hardening and exact-head CI — 2026-11-30

- Reviewed the existing Producer creative-intelligence panel and its browser-loaded deterministic analyzer. The analyzer remains offline and explicitly non-predictive; it does not read Instagram metrics, inspect rendered images/video, rewrite stories, or authorize generation.
- Hardened draft seeding so missing or unparseable screenplay scenes are no longer silently replaced with generic invented scene beats. The editor must provide real scene summaries before scoring can proceed.
- Clarified that per-scene durations are an equal split estimate based on the selected Short/Episode length, not measured timing from an edited video.
- Extended tests/creative-preflight.test.cjs to verify the browser global and Node entry point produce identical scores, Producer UI wiring is present, identity confirmation remains false, and invented fallback scenes cannot return.
- Exact-head validation on 019352a0cc49f2f1e5322e16bce90ab01a7cf528: quality-gates run #46406441593 and Preview isolation run #46406441574 both passed. The creative preflight unit test, Producer UI wiring test, all existing static/QA tests, read-only Worker health/auth, and secret-name-only audit passed.
- PR #42 remains OPEN/DRAFT and unmerged. No image/video provider, Meta API, quota, secret value, Production deployment, or live Cloudflare resource was accessed or changed.


## 44. Strict visual-defect gate and canonical asset runtime contract — 2026-11-30

- Tightened Producer image QA: a candidate now fails unless the model explicitly reports `VISIBLE DEFECTS: none` (or an equivalent explicit no-defect phrase). Missing disclosure, uncertainty, or any reported defect fails the QA parser; a high photorealism/anatomy score cannot override it.
- Added direct tests for clean QA, reported defects, and missing defect disclosure. The first negative-test fixture mistakenly attempted to remove a newline after the final line; corrected the fixture rather than weakening the QA rule.
- Added docs/REFERENCE_ASSET_RUNTIME_CONTRACT_2026-11-30.md after inspecting the Worker. Current registry validation checks metadata only and does not retrieve/hash canonical image bytes or supply them as provider conditioning input. This is a hard future-release blocker; prompt-only fallback must never be described as identity preservation.
- The document defines private immutable asset storage, runtime byte hashing, provider reference-conditioning capability, source-linked scene/video lineage, strict QA, privacy, and mandatory negative tests.
- Exact-head validation on 2ead21eda2bb20b10a006ce6c882bde0614de9a6 exposed only the incorrect missing-field test fixture. After correction, quality-gates run #46407162698 and Preview isolation run #46407162687 both passed on b8caa8d59c5460efc873ef70127e2ec7dc1e744a.
- PR #42 remains OPEN/DRAFT and unmerged. No generation, provider request, Meta API call, quota spend, Worker/Production change, private asset-store provisioning, or user identity approval occurred.


## 45. Instagram owner-export batch validation — 2026-11-30

- Added `diagnostics/instagram-owner-export-batch.cjs` as the first Phase 2 import boundary for a future Instagram performance analyzer. It validates a strict JSON batch of 1–500 observations, IANA timezone, ISO timestamps, owner attestation, Professional-account scope, and per-record provenance using the existing metric validator.
- Rejects non-owner-export sources, observations timestamped after import, duplicate metric identities, conflicting units, malformed records, and invalid batches. Unavailable metrics remain `null`; valid owner-export observations cannot be upgraded above MEDIUM confidence.
- Added offline tests for valid multi-record imports, zero vs unavailable values, source mismatch, duplicates, unit conflicts, timestamps, timezone, attestation, and size limits. Added the test to PR quality gates.
- JSON validation only: no CSV parser, persistence, cross-import duplicate ledger, source-file authenticity proof, account ownership verification, Meta OAuth/API request, token, scraping, or publication action.
- No Production deployment, merge, provider call, image/video generation, or quota spend.


## 46. Budget revocation metadata hardening — 2026-11-30

- Tightened the pure budget-revocation proposal validator to enforce raw input length limits before trimming and reject ASCII control characters in operator labels and reasons.
- Added negative tests for oversized whitespace-only actors, newline/control-character injection, overlong reasons, and NUL characters.
- This remains proposal validation only: actor authentication, durable persistence, transactional compare-and-swap, trusted audit writing, Cloudflare provisioning, and generation authorization are not implemented by this change.
- No public endpoint, secret access, provider call, Instagram request, media generation, merge, or deployment.


## 47. LEO archive visual review and identity approval boundary — 2026-11-30

- Retrieved and visually inspected the original Library assets `Leo on a Parisian Luxury Balcony.png` (2026-11-21; `file_00000000858c82109069993facf40c0d`) and `Elegant Couple Portrait in a Luxe Interior.png` (2026-11-28; `file_000000009e948210be68fc6fbfaa986a`).
- The solo balcony image is useful for a face-only visual comparison; the 2026-11-28 couple portrait has a broadly similar male styling/face concept. This resemblance does not prove common source lineage or map either file to the later revised LEO that the user said was better.
- Preserved recovered user feedback from 2026-11-25: an older LEO was rejected as unattractive/not handsome; a revision was considered better but still required a more natural appearance. Neither was final-approved.
- Added exact asset IDs, direct visual observations, limitations, and non-canonical status to `docs/ASSET_REGISTRY.md`. Both assets remain historical/unverified comparison-only; neither inherits prior positive feedback.
- No new image was generated, no private asset was copied to GitHub, and no image/video provider, Worker endpoint, quota, or Production resource was used.
- Current visual blocker remains unchanged: no explicitly approved LEO canonical reference pack with verifiable source lineage. Keep image editing, scene generation, animatic assembly, and image-to-video fail-closed.
- PR #42 remains OPEN/DRAFT/unmerged. This is a documentation-only update; await exact-head CI before claiming verification.


## 2026-12-01 — LEO archive visual audit

### Completed
- Resumed from the 2026-11-30 checkpoint without touching the production site or Worker.
- Retrieved three private Library LEO candidates and inspected the original PNGs at full resolution:
  - `LEO-CAND-ARCH-001`: `Leo on a Parisian Luxury Balcony.png`, Library ID `file_00000000858c82109069993facf40c0d`, SHA-256 `3bb8417a6601401ec52a770c66552a2846e44a35eed88655e831a9e61778cacb`.
  - `LEO-CAND-ARCH-002`: `Confident Portrait Overlooking Paris.png`, Library ID `file_000000007798821094b376c2c2e19980`, SHA-256 `a1cb0ea90f24639a1f6c7462fdb3ba57fe0a050e622856af2e11e2cca9d81b6a`.
  - `LEO-CAND-ARCH-003`: `Elegant Portrait in a Luxurious Interior.png`, Library ID `file_0000000023b08210ad32808058757ead`, SHA-256 `54e4e73ca2c955d4ba583d30d77dc5e2759216715fb5bcd76e3aaba2887321cf`.
- Visual findings: all three show a similar dark-wavy-haired, short-stubble, luxury-European male concept. Candidate 003 is the cleanest neutral face crop; 001 provides wider body/neck/shoulder evidence; 002 provides additional arm/hand evidence but has foreground perspective distortion. Similarity does not prove common source lineage.
- No exact user approval, parent-image lineage, original prompt, model/version, or seed was recovered for these three exact files. They remain EXPERIMENTAL / UNVERIFIED.
- Added the detailed inventory, hashes, direct inspection notes, and restrictions to `docs/CANONICAL_CHARACTER_REFERENCE_PACK_SPEC.md` on this branch. Private image bytes were not uploaded to the repository.
- The documentation commit is `f8125acd77d15266ad07559fcd8ed75c4491fc8b`. No workflow run was returned for this docs-only commit. Existing exact-head code validation run #648 (4/4 jobs) remains the latest recorded successful code validation.

### Preserved constraints
- Do not select or canonize any LEO candidate without explicit approval tied to its exact candidate ID.
- Do not generate more images merely to create a six-image pack. The user's prior limit was one experimental image at a time; no new generation was performed.
- Do not start video generation or consume provider quota while either character's approved reference pack is incomplete.
- PR #42 remains Draft/open and unmerged. Production Pages and Worker remain unchanged.

### Next single action
Recover the original LEO design conversation and map the user's “ugly/not handsome” → “better” → “more natural” feedback to an exact historical image/file ID. If the mapping cannot be proven, present only a small labeled review of existing private candidates and ask for an exact-ID decision; do not infer approval.


## 2026-12-01 — Exact LEO face-anchor approval recorded

### User decision
- The user explicitly confirmed **LEO-CAND-ARCH-003** as the selected LEO face reference.
- LEO-CAND-ARCH-001 and LEO-CAND-ARCH-002 are rejected and must not be used as LEO references or derivatives.
- Approved source: `Elegant Portrait in a Luxurious Interior.png`; private Library ID `file_0000000023b08210ad32808058757ead`; SHA-256 `54e4e73ca2c955d4ba583d30d77dc5e2759216715fb5bcd76e3aaba2887321cf`.
- Approval scope is **face anchor only**. It does not approve a complete multi-angle/body pack, paid generation, image-to-video, or production release.

### Documentation update
- Updated `docs/CANONICAL_CHARACTER_REFERENCE_PACK_SPEC.md` with the exact approval record, rejected IDs, asset hash, and limitations.
- Commit: `0cb1382717234c86cfbedb68c7a9891a6e6d5041`.
- Private image bytes remain in the Library; no private image was uploaded to GitHub.
- PR #42 remains Draft/open/unmerged. This docs-only change does not modify production Pages, Worker, secrets, or provider settings.

### Next controlled step
- Prepare a source-linked three-quarter view from the exact approved LEO-003 asset only, changing head angle while preserving identity, hairline, beard, skin texture, jaw, and jaw-to-neck transition.
- Verify source lineage and compare side-by-side. If source-linked editing cannot be verified or the face drifts, stop; do not substitute a fresh generation.
- Keep image-to-video and production gates blocked until LUNA's exact reference is approved and both characters pass full identity, anatomy, realism, and continuity checks.


## 2026-12-01 — LEO naturalization feedback

- User clarified that candidate 003 is only the best among the three; it is still visibly unnatural and needs subtle naturalizing changes. Candidates 001 and 002 remain rejected.
- Revised the character reference specification: LEO-003 is now recorded as the preferred provisional baseline, **not a final naturalistic reference approval**.
- Two exploratory image outputs generated in this turn had no parent-image lineage (`parent_gen_id: null`, `edit_op: null`). They are independent generations and are not accepted as LEO derivatives or replacements. Do not use them in the reference pack or video pipeline.
- Documentation commit: `a1cfc42b6f69b410a4d6aed36e282d8a3e86f31e`.
- Required next step: use a genuine image-edit workflow that accepts the exact private LEO-003 source file and can preserve/verify source lineage. Refine only skin microtexture, natural asymmetry, fine facial hair, less retouched details, lighting and expression. Preserve the recognizable face geometry, hairline, eye appearance, beard pattern, jaw and jaw-to-neck relationship. If source-linked editing is unavailable, stop rather than create more unrelated portraits.
- No production Pages/Worker changes, paid provider calls, image-to-video runs, or public uploads of private image bytes.
- PR #42 remains Draft/open/unmerged; all production gates remain blocked.


## 2026-12-01 — Facial charm and model appeal requirement

- User clarified that the goal is not only realism: both LUNA and LEO need a little more **face charm, attractiveness and charisma** — especially a more engaging gaze, appealing expression, photogenic facial harmony and a memorable presence.
- Add “facial appeal / charm” as a separate QA axis alongside realism, identity consistency, anatomy and continuity. Keep it subtle and believable; no exaggerated features or beauty-filter/plastic finish.
- For LEO-003, refinement must make him more naturally handsome and charismatic while preserving the exact identity anchor. LEO-003 remains provisional; 001 and 002 remain rejected.
- No new independent portraits are to be passed off as edits. The source-linked editing limitation remains unresolved; production and video gates stay blocked until a genuine source-based edit can be verified.


## 2026-12-01 — Visual generation and budget integration audit

- Re-reviewed the exact PR #42 patches for `worker.js`, `producer.html`, the character registry, one-shot budget validator, Durable Object class, and related tests.
- Confirmed the Worker intentionally returns HTTP 423 for image, source-linked image-edit, and image-to-video routes before any provider call. Even a registry-verified reference receives `GENERATION_BUDGET_AUTHORIZATION_REQUIRED`; no provider generation is enabled in this branch.
- Important integration boundary: `docs/GENERATION_BUDGET_PROVISIONING_CONTRACT_2026-11-30.md` explicitly records that budget provisioning/revocation is design-only; no trusted provisioning tool, Preview Durable Object namespace, Wrangler binding, or Worker integration exists. The Durable Object class only implements atomic claim against a pre-existing record and is not wired to the Worker. A successful claim returns `generationStarted: false`.
- The current budget authorization tests use an in-memory atomic-claim mock; the Durable Object tests use mock storage. They do not prove live Cloudflare SQLite concurrency, real administrative identity, budget persistence, or provider-call authorization.
- The Worker registry gate validates server-side candidate/approval/lineage metadata, but it does not itself assess visual quality. CI static assertions and health checks do not prove photorealism, facial attractiveness, anatomy, or cross-scene identity continuity.
- PR #42 remains Draft/open/unmerged. No production Pages/Worker deployment, Cloudflare binding/namespace change, secret read, provider request, paid generation, or quota consumption was performed during this audit.
- Next engineering milestone, if later authorized: implement and test the isolated Preview-only budget provisioning and revocation boundary, deploy a Preview-only SQLite Durable Object namespace, wire the Worker to verify reference then claim the exact one-shot budget, and keep a separate explicit generation authorization gate. Do not connect this path to Production or invoke a provider without explicit approval and a defined spend ceiling.
- Visual milestone remains independent and blocking: obtain a genuine source-linked edit of the exact LEO-003 image; do not substitute a fresh generation. LUNA's reference must also receive exact-ID approval. Both must pass identity, naturalism, anatomy, appeal/charm, and continuity checks before any video test.


## 2026-12-02 — Preview-only budget admin RPC and runtime validation

- Implemented a branch-only admin boundary in `worker.preview.js` and `diagnostics/preview-budget-admin-handler.mjs`. It exposes only POST provisioning and revocation routes; non-admin paths delegate to the existing Worker. Production `worker.js` does not import this handler.
- Admin calls require the platform-provided `ctx.access.getIdentity()`, a syntactically valid explicit email allowlist, and an exact `ctx.access.aud === PREVIEW_ACCESS_AUD` match. Browser-supplied actor values are not accepted. The handler fails closed when Access identity/audience, trusted registry/policy settings, or the isolated Durable Object binding is missing.
- `GenerationBudgetDO` now extends Cloudflare's official `DurableObject` base. Its internal RPC-only `provision` and `revoke` methods and the `claim` method use the documented SQLite transaction form `ctx.storage.transaction(async () => ...)` with `ctx.storage.get/put` inside the callback. No public `/provision` or `/revoke` HTTP route exists.
- Added strict route tests, Access audience pinning tests, a Node-only loader shim for `cloudflare:workers`, explicit RPC-base inheritance assertion, SQLite-shaped mock storage tests, and static Production/Preview config isolation assertions.
- Verified CI on the latest PR head `ba5cf465a2aa66956b4ecfc76cfa1d9692112caa`: PR Quality Gates run #927 passed all jobs, including exact PR Preview health/auth, read-only Production health/auth, and the Cloudflare binding audit; Preview Registry Isolation run #261 passed all tests. The Preview suite confirmed the admin HTTP gate, Access-audience pinning, Durable Object class/entrypoint, mock provision/claim/revoke transactions, and the visual-generation lock. The read-only Cloudflare audit returned HTTP 404 for `luna-preview-budget-isolated`, confirming that the separate admin Worker is not deployed. The Production settings endpoint returned HTTP 200 but exposed no binding names; secret presence is therefore not inferred from that listing, and the invalid-token health/auth smoke remains the evidence for Production POST protection. These are CI/mock and read-only configuration checks, not proof of live Cloudflare Access, namespace creation, RPC transport, or production-grade SQLite concurrency.
- Added a read-only Cloudflare audit for both `orange-firefly-6434` and `luna-preview-budget-isolated`. It reports binding names/types and configuration-presence booleans only; it never reads or logs secret values. If the isolated Worker is absent, the audit reports it as not deployed rather than creating it.
- Added a pinned Wrangler `4.135.0` dry-run for `wrangler.preview.toml` to the Preview CI. Runs #259 and #261 successfully bundled the isolated admin Worker (176.38 KiB / 42.16 KiB gzip). Wrangler reported exactly one binding, `env.GENERATION_BUDGETS (GenerationBudgetDO)`, and no AI binding; `--dry-run` exited without upload. Nothing was deployed or provisioned. PR Quality Gates run #925 also passed all jobs on the same code revision.
- Current state: the separate `luna-preview-budget-isolated` Worker, its Access application, `PREVIEW_ACCESS_AUD`, email allowlist, trusted registry/policy, and SQLite namespace are still not configured/deployed/live-tested. Do not populate an approved registry from experimental LUNA/LEO images. Do not provision a real budget or invoke a provider until both exact reference assets are approved, provider/model and one-shot ceiling are fixed, and the owner explicitly authorizes spend.
- The main Worker visual-generation routes remain HTTP 423 and no media generation has been invoked. No Production deployment, secret mutation, namespace binding, paid provider call, or quota consumption was performed. PR #42 remains Draft/open/unmerged.
- Next safe step: use the read-only audit to establish whether the isolated Worker exists; if absent, prepare a separate owner-reviewed Preview deployment handoff. Do not deploy or change Cloudflare account settings without the required Access and budget configuration.
