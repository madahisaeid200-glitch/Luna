# LUNA Scene QA — Server Trust Boundary

Status: design boundary documented; server-side scene assessment is **not integrated**.

This document is deliberately conservative. The pure validator in `diagnostics/scene-qa-v1.mjs` checks the shape and consistency of an evidence record. It does not establish that the evidence is genuine. A caller could forge a structurally valid record unless the Worker constructs it from private storage and trusted provider responses.

## Current verified state

- `worker.js` now includes the PR #45 server episode-QA gate. It returns HTTP 200 with `REVIEW` and explicit readiness blockers; private R2 round-trip, trusted vision, and trusted video-decoder readiness remain false until separately verified. The route performs no storage or provider request.
- The v1 validator is not imported or invoked by the Worker.
- The Producer still performs visual QA and fictional-character appearance checks in browser code. Those checks are useful as a preview/advisory gate, but browser state and reports are user-controlled and are not trusted authorization.
- Scene images and local QA state may be stored in browser-local storage. This is not equivalent to private server-side asset storage.
- No verified R2 binding for scene assets or owner-approved LUNA/LEO anchors is configured in this branch.
- The Worker has a shared default-closed cost firewall for `image`, `image_edit`, and `video`, before any generation provider call. It is a branch-only change until separately reviewed, merged, and deployed.
- The Worker rejects every `video` request with `SERVER_SCENE_QA_NOT_AVAILABLE` even if the owner opens the cost window; the Wan generation submission handler is removed. Read-only Wan metadata diagnostics remain separate. Browser `qaPassed` and `identityPassed` flags cannot bypass this server-side stop. This is still a branch-only change until reviewed, merged, and deployed.

## Required trust flow before any trusted PASS

1. The authenticated Producer submits only opaque identifiers: episode ID, scene ID, scene asset ID, and the two approved anchor asset IDs. It must not submit a trusted QA record, score, provider ID, digest, owner-review result, or authorization flag.
2. The Worker validates identifier syntax and ownership/episode association. It resolves all asset IDs using a private server-side R2 binding; clients cannot select arbitrary object keys.
3. The Worker reads the exact bytes for the scene and both anchors from private storage, calculates SHA-256 itself, checks size and MIME by inspecting bytes, and rejects missing, oversized, malformed, or mismatched assets.
4. A server-configured, allowlisted vision provider/model assesses the exact scene bytes and compares appearance against the separately owner-approved LUNA and LEO anchor assets. Provider/model IDs and assessment IDs are written by the server, not copied from request fields.
5. The resulting evidence record is assembled inside the Worker (or another trusted server), then passed to `validateSceneQaV1` with server-owned provider/model allowlists and a non-empty `expectedOwnerId` loaded from trusted server configuration. The validator rejects missing owner configuration and accepts an owner review only when `review.reviewerId` exactly matches that configured owner ID, in addition to matching the assessment ID, scene asset ID, and SHA-256. The validator's `PASS` means only that the evidence contract passed; it is not biometric identity proof and does not authorize generation or publication.
   The LUNA and LEO anchor records must resolve to distinct private assets with distinct SHA-256 digests; reusing one image for both characters yields `SCENE_QA_CHARACTER_ANCHORS_NOT_DISTINCT` and remains `REVIEW`.
6. Owner review is a separate authenticated action bound to the same assessment ID, scene asset ID, and SHA-256. A review of an older or edited asset must not carry forward.
7. Any edit, replacement, or re-upload invalidates all previous QA and owner-review evidence for that asset. The next assessment must use the new server-computed digest.
8. Until R2, provider, anchor approval, and review storage are all available and verified, the server result must remain `REVIEW` and all downstream generation/publication authorization flags must remain false.

## Security invariants

- Never accept client-supplied `TRUSTED_SCENE_QA`, `SCENE_VISUAL_QA_ACCEPTED`, `identityVerified`, `generationAuthorized`, or client-reported provider/model evidence as proof.
- Never treat browser-side `qaPassed` or `identityPassed` booleans as trusted server approval. They are UI hints only.
- Never call a paid or quota-limited provider during health checks, static tests, or contract tests.
- Keep `identityVerified` and `biometricRecognitionPerformed` false. This workflow checks fictional-character visual continuity, not real-person identity. The per-character field is named `visualConsistencyScore` to avoid presenting it as biometric face matching; it is only advisory visual evidence and remains subject to owner review.
- Keep image/video generation closed by default. A QA PASS must not open the cost firewall.
- Do not add a Production R2 binding while developing or testing Preview. Preview and Production storage must be separate.
- Never log access tokens, provider secrets, private asset bytes, or signed private URLs.

## Integration blockers

Trusted scene-QA implementation and Preview validation must wait until the owner supplies the exact name of a dedicated private **Preview-only** R2 bucket and separately approves the actual LUNA and LEO reference images that will become character anchors. Do not invent bucket names or substitute generated examples for owner-approved anchors. Production storage and generation remain out of scope.

## Acceptance tests for the future server integration

- Client-supplied evidence/approval fields are ignored or rejected.
- The Worker computes every digest from bytes it retrieved from private storage.
- Cross-episode asset IDs and unapproved anchors are rejected.
- Provider/model allowlists come only from Worker configuration.
- Provider timeout, malformed output, missing storage, or missing owner review yields `REVIEW`, never PASS.
- Asset edit/replacement invalidates prior evidence and owner review.
- Health, ping, and contract tests invoke no image/video provider and consume no generation quota.
- Generation remains disabled unless separately enabled for an explicitly approved limited test window.
