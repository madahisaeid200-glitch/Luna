# LUNA/LEO real-media QA integration plan

## Purpose

Move from offline evidence-contract tests to trustworthy evaluation of actual
LUNA/LEO images and rendered video without treating model-generated scores as
proof of identity or publication readiness.

This plan does not select or enable a provider. Provider use remains blocked
until the owner explicitly approves the provider, model, data transfer, license,
and cost boundary.

## Current verified boundary

- Offline scene, appearance, temporal, face-geometry, and episode-report tests
  validate input/output contracts only; they do not inspect pixels or decode
  video.
- The authenticated Worker `episode_qa` route ignores client-supplied PASS,
  identity, and generation flags and returns `REVIEW`.
- The video route checks the server-side gate before uploading a reference to
  the external video service. Since the gate is fail-closed, generation remains
  blocked.
- Private R2 routes and owner-reviewed character-anchor records are implemented
  against in-memory fixtures, but the real `LUNA_ASSETS` binding is not
  provisioned.
- An owner approval record means that a person completed a checklist. It is
  not biometric identity verification and does not authorize generation.

## Required pipeline (do not skip stages)

1. **Private asset provenance**
   - Provision a private R2 bucket and bind it as `LUNA_ASSETS`.
   - Upload a synthetic fixture first; verify readback bytes, MIME signature,
     byte length, and server-computed SHA-256.
   - Reject altered keys, manifests, digests, and mismatched content.
   - Keep public bucket access, public listings, and public object URLs disabled.

2. **Separate character anchors**
   - Store distinct owner-reviewed reference assets for `LUNA` and `LEO`.
   - Require a human-readable checklist and immutable approval record for each.
   - Never reuse one character's anchor as the other character's reference.
   - Revalidate the referenced asset digest whenever an approval is retrieved.

3. **Consent and provider allowlisting**
   - Before any real reference image or video frame leaves the Worker, require
     explicit owner approval for data transfer, provider terms/license, provider
     ID, model ID, and cost/retention policy.
   - Keep provider and model allowlists explicit and deny by default.
   - Do not send private character assets to a provider merely because an API
     key happens to be configured.
   - Record the provider/model and a unique assessment ID for every assessment.

4. **Actual image evaluation**
   - Evaluate each scene image against the correct character anchor separately.
   - Return per-character results, not one blended score for the couple.
   - Require visible, sufficiently large, unobstructed faces; otherwise return
     `REVIEW`, not a guessed match.
   - Assess face/neck transition, head-to-body proportions, hands/fingers,
     anatomy, lighting, reflections, extra faces, and scene photorealism.
   - Treat similarity scores as model evidence, never as identity proof.

5. **Actual video evaluation**
   - Decode the submitted video on a trusted server-side path.
   - Create a deterministic, ordered frame manifest with timestamps and
     SHA-256 digests; bind every assessment to the exact video digest and
     sampled-frame manifest.
   - Sample enough frames to catch cuts, motion transitions, and identity drift;
     a sparse sample must not be described as full-video inspection.
   - Assess temporal face consistency, face/neck geometry, body proportions,
     hand deformation, lighting continuity, and abrupt wardrobe/character
     changes. Decode failures or missing coverage return `REVIEW`.

6. **Human review and release**
   - Present the actual candidate frames and defect timestamps to a human reviewer.
   - A model PASS is only a technical evidence result. Human approval remains
     required before any generation, regeneration, or publication decision.
   - Keep `identityVerified=false`, `generationAuthorized=false`, and
     `generationStarted=false` until a separately reviewed release policy
     explicitly changes the gate.

## Minimum acceptance tests before enabling a provider

- Missing consent, transfer approval, license approval, provider ID, or model ID
  fails closed.
- A provider/model not on the allowlist is never called.
- LUNA and LEO anchor swaps are rejected.
- An image with an obscured or tiny face returns REVIEW.
- A synthetic defect fixture for face/neck mismatch is detected or escalated
  to human review; it must not silently pass.
- A changed video byte or sampled-frame manifest invalidates prior assessments.
- Duplicate/replayed assessment IDs are rejected.
- Client-forged PASS or authorization flags never affect the server gate.
- No test invokes paid image/video generation or consumes provider credits.

## Explicit non-goals

This pipeline is not facial recognition, biometric identity verification,
proof that a generated person is a real person, or an automatic publication
approval system. It is a quality-control and provenance workflow with
human review.


## Image-generation cost firewall

The Worker image-generation routes `image` and `image_edit` are disabled
unless the owner-controlled Worker variable
`LUNA_IMAGE_GENERATION_ENABLED=true` is explicitly configured. The check runs
before Cloudflare Workers AI or any fallback image provider is called.
Browser request fields cannot enable this switch. The default, when the
variable is absent or any value other than the exact string `true`, is HTTP
409 with `IMAGE_GENERATION_DISABLED_BY_COST_FIREWALL` and
`generationStarted=false`.

Do not enable this variable as part of routine deployment or Preview setup.
Before a controlled image test, the owner must explicitly approve the test
window, provider route, expected quota/cost boundary, number of attempts, and
whether reference images may be transferred externally. Disable the variable
again immediately after the approved test. Video generation remains separately
blocked by the server-side episode QA gate.


## Current Producer/Worker adapter contract gap (2026-12-06)

The current browser and server modules are not yet wired to one another, and
must not be treated as a working trusted-QA pipeline:

- `diagnostics/vision-qa-adapter.mjs` returns a digest-bound
  `SCENE_VISUAL_QA_ACCEPTED` result with `accepted`, `providerId`,
  `assessmentId`, `model`, `sceneSha256`, and bounded visual checks.
  It deliberately returns `identityVerified=false` and does not authorize
  generation.
- The current Producer helper `canUseLunaVisionAssessmentForQa` instead
  expects a different envelope (`assessmentType=TRUSTED_SCENE_QA`,
  `providerTrust=VERIFIED`, `evidenceProvenance=SERVER_VERIFIED_MEDIA`,
  `humanReviewRequired=false`, `identityVerified=false`, and
  `characterAppearanceContinuityVerified=true`). The current adapter does not
  emit that envelope: it returns `SCENE_VISUAL_QA_ACCEPTED` with digest-bound
  scene-quality checks, and deliberately does not claim character appearance
  continuity. The mismatch is the envelope/schema, not an `identityVerified`
  value conflict; `identityVerified=false` must remain false.
- The Worker reference-image prompt was corrected on 2026-12-06 to ask
  for independent visual-appearance comparisons against the fictional
  characters' references and explicitly state that the task is not identity or
  biometric verification. A regression test now verifies that a successful
  third-party vision response remains advisory (`ADVISORY_IMAGE_REVIEW`),
  unverified, and unable to authorize generation. This advisory path is still
  not a trusted scene-QA provider and cannot approve a scene.
- The Worker `episode_qa` route currently hard-codes trusted vision and video
  readiness to false. Therefore the mismatch above cannot unlock generation
  today; it is a future integration defect, not evidence that a trusted path is
  active.

### Required resolution before wiring the adapter

1. Define one versioned server-owned response schema shared by the adapter,
   Worker route, tests, and Producer. Bind every result to the exact stored
   asset digest and, for video, the exact ordered frame manifest and video
   digest.
2. Keep `identityVerified=false` permanently for this visual-QA workflow.
   Use a separate field such as `characterAppearanceContinuity` for
   model-reported appearance similarity to the two approved fictional
   character anchors. Do not make `identityVerified=true` a prerequisite.
3. Separate technical scene-quality evidence, appearance-continuity evidence,
   and owner review. A provider PASS must not silently satisfy human review or
   episode release policy. Require explicit owner review before any release
   decision.
4. Add contract tests proving the real adapter output is accepted only through
   the server-owned schema, that the browser cannot forge its fields, and that
   missing owner review, mismatched anchors, stale digests, or untrusted
   providers remain REVIEW.
5. Only after these tests pass should the Worker integration be implemented.
   Until then, keep `episode_qa` at REVIEW and video generation blocked.

This is a documentation finding only. It does not activate a provider, change
the Worker, enable R2, alter cost controls, or authorize image/video
generation.


## Latest validation snapshot (2026-12-06)

- Latest PR head: `bd5726079cc290323af68cc3748435451cdaec25`.
- Pull request workflow run [47644985795](https://github.com/madahisaeid200-glitch/Luna/actions/runs/47644985795) completed with all four jobs successful.
- Static/QA tests passed, including the advisory-only vision response contract, authenticated Worker asset routes using in-memory R2, owner-reviewed character-anchor validation, and rejection of persisted anchor approvals when the underlying stored asset digest changes.
- Production Worker health/auth and Cloudflare secret-name audit passed. Secret values were not read or logged.
- Exact PR Preview smoke passed. Cloudflare Preview runtime commit `394bbfea0e55f1386d4422fee8d8f2eb7b4241e7` was accepted for PR head `bd5726079cc290323af68cc3748435451cdaec25` only after GitHub's compare API verified the deployed commit is an ancestor and all intervening changes are confined to workflow/test files. Preview GET returned HTTP 200 with `ok=true`, `accessConfigured=false`, `aiBinding=true`, and `assetsConfigured=false`. A dummy-token POST returned the expected HTTP 503 because no independent Preview access secret is configured. No AI generation was invoked.
- The Preview R2 binding remains intentionally absent until a dedicated private Preview bucket is provisioned and its exact name is owner-confirmed. No real R2 storage write/read has been performed.
- PR remains Draft and unmerged. No production deployment, real R2 write, biometric recognition, external reference-image analysis, or paid AI quota use was performed.
