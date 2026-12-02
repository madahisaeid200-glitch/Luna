# Unified LUNA/LEO episode QA report

## Purpose

`buildEpisodeQaReport` combines already-validated per-scene visual QA, video temporal QA, and per-character face-geometry continuity evidence into one ordered episode report.

This is an evidence aggregation layer only. It does not decode or inspect pixels, call a vision provider, recognize biometric identity, approve publication, or authorize image/video generation.

## Required inputs

- A non-empty `episodeId`.
- A unique, ordered `expectedSceneIds` list.
- Exactly one scene row per expected ID, in the same order. Each accepted scene row is bound to the exact image SHA-256 and the accepted scene-visual-QA adapter result.
- A video SHA-256 and an ordered sample of 2–120 frames. Each frame has a unique non-negative index, a strictly increasing non-negative timestamp, and a SHA-256 digest.
- Accepted temporal-QA and face-geometry-QA results for the same video and exact sampled-frame manifest.

Both video assessment results carry:
- `videoSha256`
- `sampledFrameCount`
- `sampledFramesDigest`, calculated from the ordered `[index, timestampMs, sha256]` tuples
- `sampledFrameManifest`, the exact ordered frame manifest
- Explicit non-authorization and non-identity-verification flags

A same-length but different frame list is rejected. Reordering, changed frame digests, changed timestamps, duplicate indexes, or mismatched assessment provenance cannot be silently accepted.

## Status semantics

| Status | Meaning |
| --- | --- |
| `PASS` | All supplied evidence contracts are present, accepted, and bound to the same scene/video manifests. Human review is still required. |
| `REVIEW` | Required evidence is missing or incomplete. This is not a pass. |
| `REJECT` | Evidence is rejected, malformed, contradictory, out of order, or digest-mismatched. |

## Safety invariants

Every report sets:
- `identityVerified: false`
- `generationAuthorized: false`
- `generationStarted: false`
- `humanReviewRequired: true`

An all-`PASS` report means only that the supplied provider-reported QA evidence passed its contracts. It is not proof that LUNA and LEO are the correct people, that the media is photorealistic, or that a human has approved the episode.

## Test command

```sh
node --test tests/episode-qa-report.test.mjs
```

The test uses offline fixtures only. It does not contact a vision provider, storage service, Cloudflare Worker, or generation endpoint.
