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
