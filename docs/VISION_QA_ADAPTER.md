# LUNA scene visual QA adapter contract

**Implementation status:** fail-closed adapter boundary and offline contract tests added. No production provider is configured or called by the repository workflow.

## Scope

`diagnostics/vision-qa-adapter.mjs` accepts a caller-supplied adapter and validates a single candidate image for scene-level quality evidence. It is intentionally separate from face identity verification. It checks:

- photorealism
- anatomy
- hands
- lighting
- face/neck continuity
- body proportions
- extra faces and reflection artifacts
- explicit visible-defect list

It does not compare a face with LUNA or LEO identity anchors, assess temporal motion consistency, approve a character reference, or authorize image/video generation.

## Transfer gates

The provider is not called unless all of the following are true:

- the QA feature is explicitly enabled;
- user consent is confirmed;
- external image transfer is explicitly approved;
- the provider's license is approved for the intended use;
- the provider ID is in the server-supplied allowlist;
- an adapter implementation is present;
- the image uses JPEG, PNG, or WebP and stays within the configured maximum (hard-capped at 5 MiB);
- the computed SHA-256 matches any caller-supplied expected digest.

The adapter sends a defensive copy of image bytes to the injected provider and applies a bounded timeout. A provider adapter is the only layer that may perform network transfer; no concrete provider adapter is included here.

## Evidence contract

A provider response must bind to the exact image digest, include an assessment ID and model identifier, report `decision: PASS`, provide six numeric quality scores, and explicitly report no extra faces, no reflection artifacts, and an empty visible-defects list. The minimum score floor is 8/10 and cannot be lowered by the caller.

Every result—including acceptance—sets:

- `identityVerified: false` (on accepted results)
- `generationAuthorized: false`
- `generationStarted: false`

A passing result is model-reported visual evidence only. Human review and separately calibrated identity verification remain mandatory before any future pilot.

## Video frame provenance hardening

Both temporal video QA and face-geometry continuity validators reject duplicate frame indexes, negative frame indexes, negative timestamps, non-finite timestamps, and timestamps that do not strictly increase. Regression tests cover duplicate indexes and negative timestamps. These are provenance checks only; they do not decode video or establish visual quality.

## Regression tests

`tests/vision-qa-adapter.test.mjs` covers disabled-by-default behavior, consent/transfer/license gates, provider allowlisting, malformed bytes, MIME and size limits, digest mismatch, valid evidence, malformed or low-quality output, visible defects, provider exceptions, and timeouts.

The test is wired into the PR quality-gates workflow. Its CI status must be checked on the current PR head before describing the tests as passed.

## Safety boundary

No private reference image is uploaded by these tests. The workflow uses synthetic byte fixtures and a mock provider. No credentials, Cloudflare resources, Production configuration, paid provider, AI quota, or generation route are touched.
