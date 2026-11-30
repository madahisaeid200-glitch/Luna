# Canonical Reference Asset Runtime Contract — 2026-11-30

## Purpose

Prevent a future image/video-generation release from treating a registry metadata match as proof that the image provider actually received the approved LUNA/LEO face reference. The primary LUNA requirement is stable, photorealistic identity across scenes, angles, lighting, wardrobe, and motion.

## Verified current boundary

The current Worker registry check reads `registry:v1` and validates candidate ID, character ID, declared SHA-256, approval record, and lineage metadata. It does not retrieve the original image bytes from a private asset store or hash those bytes at request time. The current visual-generation handler then returns HTTP 423 with `generationStarted:false` before any provider call. This is intentional and must remain unchanged until the prerequisites below exist.

A metadata-only registry pass must never be described as proof that the model received or preserved the canonical face. A prompt containing a character description is not an identity reference.

## Required architecture before generation can be unlocked

1. **Private immutable asset storage**
   - Store the exact approved source image bytes in a private object store (for example, a dedicated R2 bucket).
   - No public object URLs, user-controlled URLs, or public bucket access.
   - Use a server-controlled object key bound to character ID, candidate ID, and expected SHA-256.
   - Keep the registry metadata separate from image bytes; the registry stores only a validated object key, MIME type, byte length, and digest.

2. **Runtime byte verification**
   - Worker fetches the object only through its private storage binding.
   - Validate MIME type, maximum byte size, object existence, and SHA-256 of the actual bytes before any provider request.
   - Reject missing, corrupt, replaced, wrong-character, or digest-mismatched objects with a non-retryable error.
   - Never trust a digest copied from the browser request or a mutable public URL.

3. **Provider capability contract**
   - Each image provider adapter must explicitly declare whether it supports image-reference conditioning or source-linked editing.
   - The exact canonical image bytes (or a provider-supported private upload derived from those bytes) must be supplied as an image input, not merely described in text.
   - If a provider cannot accept the reference image, fail closed. Do not silently fall back to text-to-image while claiming identity preservation.
   - Record provider/model, reference digest, operation, parent generation ID, and returned generation ID in lineage metadata.

4. **Scene and video lineage**
   - Every new angle or scene must be a verified derivative of the approved source or of a verified scene derivative.
   - Each derivative must retain parent character ID, parent candidate ID, parent digest, edit operation, provider/model, and generation ID.
   - Video generation must use a verified, approved scene image as its actual conditioning input; a text-only prompt cannot satisfy the identity-lock requirement.
   - For two-character scenes, both LUNA and LEO reference inputs must be provided and verified independently.

5. **Independent quality assurance**
   - Compare each candidate image against the exact approved reference bytes.
   - Require explicit identity-match results for both faces; uncertainty, occlusion, small faces, or missing fields fail.
   - Require explicit disclosure of visible defects. Missing defect disclosure or any reported defect fails the current strict QA gate.
   - A vision model's self-score is only a screening signal, not proof of identity or realism. Keep human review for the initial approved pack and for borderline outputs.
   - Assess face/neck integration, skin texture, hands, anatomy, lighting consistency, motion artifacts, and shot-to-shot continuity separately; do not collapse them into one photorealism score.

6. **Authorization and privacy**
   - Preserve exact user approval of candidate ID and digest, source lineage, one-shot budget authorization, expiry, and atomic consumption.
   - No automatic retry, provider failover, or budget top-up after a failed identity/quality check.
   - Keep source and generated image bytes private; logs contain identifiers, digests, and diagnostics only, never image data or access tokens.

## Mandatory negative tests

- Missing private object, storage outage, wrong MIME, oversized asset, corrupted bytes, and digest mismatch.
- Object key bound to the wrong character or candidate.
- Browser-supplied digest/object key differs from the trusted registry.
- Provider claims reference support but receives no image input.
- Provider lacks reference conditioning and attempts a text-only fallback.
- Missing or invalid parent generation ID/edit operation.
- One of two character references is absent from a two-person request.
- Vision QA omits either face match, omits visible-defect status, reports any defect, or returns UNCLEAR.
- QA pass must not itself create a budget, approve a character, or authorize a provider call.

## Current release blockers

- LUNA candidate `LUNA-CAND-20261130-002` remains provisional; the user has not approved its exact ID and digest.
- No canonical LEO candidate or approval exists.
- The Worker registry is metadata-only; no private reference-image object store is provisioned or bound.
- The dedicated Preview registry KV and Durable Object budget namespace are not provisioned or bound.
- The Worker generation route remains HTTP 423 and must remain so.

## Acceptance rule

Do not remove the Worker 423 gate until private reference bytes are available, their actual digest is verified at runtime, the selected provider demonstrably receives those bytes as conditioning input, the resulting lineage is persisted, strict QA tests pass, and a separately authorized one-shot budget is atomically consumed. A successful metadata validator alone is insufficient.
