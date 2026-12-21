# LUNA / LEO Canonical Identity System
Date: 2026-12-15
Status: architecture specification paired with a temporary production safety gate.

## Problem
Repeated text prompts do not reproduce the same face. Browser-local character descriptions and IndexedDB images do not constitute a durable, project-owned, cross-device identity source. Multiple providers may interpret prompts and references differently. A single portrait helps, but does not guarantee identity consistency.

## Immediate safety changes in this branch
- Additional scene image generation no longer falls back to text-to-image when reference-image editing fails. It stops with a clear error because text-only fallback discards the visual anchor.
- Wan video generation is temporarily blocked until an approved, project-level canonical identity pack exists. This prevents a random or merely QA-passed scene image from being treated as an approved character identity.
- This is intentionally a fail-closed safety gate, not a completed identity registry. Do not deploy to production until the full workflow and tests are implemented.

## Canonical identity registry (source of truth)
Use private project-owned object storage plus a metadata database. Browser IndexedDB is only a cache.
Each character has:
- stable character ID: LUNA / LEO;
- immutable approved pack version and approval record;
- one original approved portrait asset;
- controlled derived views (front, 3/4, profile, full-body, neutral/expression);
- locked traits (facial geometry, eye colour, hairline, skin tone, age presentation, body proportions);
- flexible traits (pose, expression, wardrobe only when episode permits);
- exact SHA-256 digest, dimensions, MIME type, creation model/provider/version, prompt, parent asset ID, and review status for every file.
Never overwrite a canonical asset. A replacement creates a new version and requires approval.

## Approval workflow
1. Keep all existing mixed/ambiguous candidate images quarantined.
2. Recover the exact candidate assets from prior user feedback and preserve provenance.
3. User selects one exact LUNA portrait and one exact LEO portrait.
4. Save originals unchanged, calculate SHA-256, assign immutable IDs.
5. Create derived views from each original; record parent-child lineage.
6. Human-review every view for same-person identity and approve the pack version.
7. Only approved packs can be attached to production jobs.

## Provider-neutral job manifest
Every character image/video job must persist:
- job ID, provider, model/version, adapter version;
- character IDs, approved pack versions, asset IDs, source SHA-256 values;
- exact reference mode and whether the provider accepted the reference;
- output asset ID and parent lineage;
- QA report, identity drift result, temporal consistency result, human approval.
The adapter must pass original reference bytes or an immutable supported reference handle. A text description is supplemental, never the identity source.

## Adapter capability policy
Each provider declares whether it supports reference image, multiple references, image editing, image-to-video, character/subject reference controls, and reference-strength settings.
- For character shots, fail closed if the provider cannot accept the required reference.
- Fail closed if reference upload/attachment fails or if the provider silently strips it.
- Provider failover is allowed only to another adapter that satisfies the same job manifest.
- Never silently downgrade to text-only generation.
- A provider without identity-reference support may be used for backgrounds or non-character inserts only.
- Seeds, prompts, LoRAs, embeddings, and proprietary character features are provider-specific aids, not portable identity guarantees.

## Generation strategy
- First create an approved canonical reference pack for each character.
- For a scene keyframe, edit/derive from the canonical portrait(s) with identity-preserving image-edit/reference controls.
- For video, prefer image-to-video from an approved scene keyframe that carries canonical lineage.
- For two-person shots, supply both independent identity references where supported; a couple collage is not a substitute for two individual anchors.
- Store each output and its lineage. Do not use a generated image as a new canonical source without human approval.

## QA
Compare each generated frame and final clip against the exact approved pack, not only against the prompt. Detect facial geometry, eyes, hairline, jaw/neck transition, skin tone, proportions, identity blending/swapping, flicker, warping, and unnatural motion. Automated QA is a screening gate; human review is still required. Any hard identity failure blocks the asset from production.

## Rollout
P0: Keep temporary fail-closed gates; add tests proving no text-only fallback and no video dispatch without approved identity manifest.
P1: Implement private project asset storage and metadata/approval API. Keep secrets server-side; never expose storage credentials in browser code.
P2: Implement provider-neutral identity manifest and adapters with exact reference digest logging.
P3: Implement immutable pack management, controlled multi-view derivation, lineage, and review UI.
P4: Run one single-character reference-to-video pilot, then one two-character interaction pilot. Compare frame-level identity and temporal stability before enabling episodes.

## Acceptance criteria
- Exactly one approved current pack version per character (older versions retained, marked superseded).
- Same approved asset IDs and SHA-256 references are used across supported providers.
- No character job dispatches without a valid approved manifest.
- Unsupported providers and failed reference uploads stop safely.
- Every output is traceable to canonical references and has a passing identity QA plus human approval.
- Project-level references are recoverable on another device/browser.
