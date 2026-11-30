# LUNA Image/Video Pipeline Audit — 2026-11-30

Status: read-only audit of the current `main` branch. No production files, Worker settings, secrets, deployed site, user data, or provider quota were changed or used.

## Executive finding

The repository contains several historical image/video proof workflows that predate the current Worker access-token requirement and the current character-identity decision. They must not be treated as valid evidence of current authenticated generation or identity preservation.

## Findings

### 1. One-image smoke workflow is gated but does not authenticate

File: `.github/workflows/luna-one-image-smoke.yml`

- Manual dispatch only, with explicit boolean `confirm_image_quota` defaulting to false and a main-branch condition. This is a useful cost guard.
- The workflow POSTs to the production Worker but does not provide an Authorization bearer token.
- Current Worker code (`worker.js`) requires `Authorization: Bearer <LUNA_ACCESS_TOKEN>` for POST and returns 401 for missing/invalid credentials.
- Therefore this workflow cannot prove current production image generation in its present form. Do not run it as-is.
- The workflow prompt/profile hardcodes an earlier LUNA look (chestnut hair and hazel eyes) rather than reading the exact user-approved candidate reference. It generates a two-person scene, not a face-lock validation.

### 2. Wan video proof uses a synthetic drawing and unauthenticated request

File: `.github/workflows/luna-wan-video-proof.yml`

- It constructs a simple canvas illustration as the input reference, not an approved LUNA/LEO identity image.
- It POSTs to the deployed Worker without the required Authorization bearer token.
- It therefore cannot validate either current authenticated video generation or real-character identity continuity.
- Even if authentication were fixed, the synthetic illustration would be an invalid identity-reference test for LUNA/LEO.

### 3. Worker image proof is unauthenticated and not character-specific

File: `.github/workflows/luna-worker-image-proof.yml`

- It POSTs an anonymous apple prompt to the deployed Worker without Authorization.
- Under the current Worker auth gate, it should receive 401; it does not validate LUNA imagery or face consistency.
- The workflow is named as a live fallback proof, but it is not evidence of a currently working authenticated image path.

### 4. Legacy anonymous provider probe is not a LUNA identity test

File: `.github/workflows/luna-image-provider-probe.yml`

- It calls the legacy Pollinations image endpoint directly, independently of the authenticated Worker and the character reference pack.
- It runs on manual dispatch and on selected pushes to main, and can make a real external image request.
- Its generic hotel-interior prompt cannot validate character identity. It should not be interpreted as a LUNA production result.

### 5. Worker code confirms the current POST authentication contract

File: `worker.js`

- POST requires a configured `LUNA_ACCESS_TOKEN` secret and a matching bearer token.
- The secret value must never be copied into repository files, workflow logs, artifacts, or browser-visible source.
- Any future authenticated test must obtain credentials through a protected CI secret and must never echo or serialize them.
- Read-only health/auth checks must remain distinct from generation requests.

## Required remediation before any generation workflow is re-enabled

1. Keep all paid/quota-consuming image and video workflows manual-only, with explicit approval inputs and a documented maximum request count.
2. Do not pass a production token to generic smoke tests. Prefer a dedicated preview Worker and a dedicated preview secret.
3. If a production test is ever explicitly authorized, inject the bearer token only from a protected GitHub Actions secret, suppress shell tracing, never print headers/token, and send exactly one request.
4. Replace hardcoded identity descriptions with a versioned, user-approved reference ID and immutable asset digest. A text description alone is not an identity lock.
5. Use a source-linked image edit or provider-supported character-reference mechanism; independent text-to-image generations are not continuity evidence.
6. Test one character in one neutral portrait first. Inspect face geometry, hairline, eye color, neck transition, skin texture, and anatomy before any two-person or video test.
7. Keep generated artifacts private; do not commit reference images or credentials to the public repository.
8. Add explicit checks that reject an unapproved reference ID, missing reference digest, or profile mismatch before a generation request can be sent.
9. Require a QA scorecard and explicit user approval before promoting any candidate to canonical status.
10. Do not use automatic retries or provider failover for image/video generation unless the request budget and provider are explicitly authorized.

## Current decision

- Do not run the existing one-image, Wan video, or Worker image proof workflows as-is.
- Do not infer that a successful Worker health/auth check proves model generation.
- Do not treat any legacy generic image or synthetic-video artifact as a LUNA/LEO character reference.
- Continue with a no-quota, source-linked reference workflow and keep production generation blocked until exact reference approval and safe authenticated test design are in place.

## Scope and verification

This audit was based on the current `main` versions of:
- `.github/workflows/luna-one-image-smoke.yml`
- `.github/workflows/luna-wan-video-proof.yml`
- `.github/workflows/luna-worker-image-proof.yml`
- `.github/workflows/luna-image-provider-probe.yml`
- `worker.js`
- `producer.html`
- `docs/CHARACTER_REALISM_QA_PROTOCOL.md`

Documentation-only proposal. No workflow was dispatched, no production POST was made, no provider was contacted, and no quota was consumed.
