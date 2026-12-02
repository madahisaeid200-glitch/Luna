# LUNA/LEO Generation Preflight Gate — 2026-11-30

Status: specification only. This document does not enable generation, call a provider, or authorize use of any candidate.

## Purpose

Prevent an image/video request from being sent unless the exact character reference is explicitly approved, immutable, and traceable. The current LUNA candidate 002 remains provisional; therefore the expected production decision today is **BLOCK**. LEO also has no approved canonical reference pack.

## Required request manifest

Every future generation request must carry a manifest with:

- `character_id`: exactly `LUNA` or `LEO` for a single-character test; a two-character shot must name both separately.
- `reference_pack_version`: immutable version identifier.
- `reference_asset_id`: exact private Library asset identifier or approved secure asset handle; never a public repository path.
- `reference_sha256`: SHA-256 of the exact reference bytes.
- `approval_status`: must be `approved`, not `provisional`, `candidate`, or missing.
- `approval_record_id`: traceable record of the user's explicit approval of that exact asset/version.
- `operation`: `source_linked_edit` or a provider-supported reference-conditioned generation mode. Plain text-to-image is not an identity-preserving operation.
- `provider`, `model`, `duration`, `resolution`, and `estimated_cost`.
- `request_budget_id`: an explicitly authorized one-shot budget for this test.

Never put image bytes, access tokens, or secret values in this manifest or in public Git history.

## Deterministic preflight order

1. Validate the manifest schema and reject unknown character IDs or operation types.
2. Resolve the exact reference asset from the private approved asset store.
3. Recompute SHA-256 from the resolved bytes; reject any mismatch.
4. Confirm the asset/version is marked approved and has an approval record matching the same character, asset ID, and digest.
5. Confirm the requested character profile matches the approved reference pack; reject stale hardcoded descriptions.
6. Confirm source lineage is available for an edit, or that the provider explicitly supports reference conditioning. Similarity by eye is not lineage.
7. Confirm the selected provider/model is on the approved test allowlist and supports the requested operation.
8. Confirm the request budget is active, allows exactly the intended count, and covers the estimated cost.
9. Confirm the output destination is private and no credentials or reference bytes will be logged.
10. Only after every check passes may a generation adapter be invoked.

Any failed, missing, ambiguous, or unavailable check must fail closed. Do not silently fall back to text-to-image, another reference, another provider, or a retry.

## Current expected decisions

| Request | Expected result | Reason |
|---|---|---|
| LUNA candidate 002 | BLOCK | User feedback is positive but exact-ID approval is not recorded |
| LUNA angle test 001 | BLOCK | Independent generation; no parent-image lineage |
| LUNA scene test 001 | BLOCK | No parent generation or edit operation |
| Any historical LUNA portrait | BLOCK | Not explicitly approved as canonical |
| LEO reference | BLOCK | No approved canonical pack is recorded |
| Two-character LUNA+LEO shot | BLOCK | Both character packs must independently pass approval |

## No-quota test matrix

These tests must run against a pure preflight function with a mocked generation adapter. The adapter must assert that it was never called for all blocked cases.

| Test | Input defect | Expected result |
|---|---|---|
| P01 | Missing manifest | BLOCK: missing_manifest |
| P02 | Provisional approval status | BLOCK: reference_not_approved |
| P03 | Missing approval record | BLOCK: approval_record_missing |
| P04 | Approval belongs to another asset/version | BLOCK: approval_mismatch |
| P05 | SHA-256 differs from stored digest | BLOCK: reference_digest_mismatch |
| P06 | Asset cannot be resolved | BLOCK: reference_unavailable |
| P07 | Plain text-to-image operation | BLOCK: source_lineage_not_proven |
| P08 | Unsupported provider reference mode | BLOCK: reference_mode_unsupported |
| P09 | Profile conflicts with reference pack | BLOCK: profile_mismatch |
| P10 | Provider/model not allowlisted | BLOCK: provider_not_approved |
| P11 | Missing or exhausted budget | BLOCK: budget_not_authorized |
| P12 | Output destination is public | BLOCK: output_not_private |
| P13 | Two-character shot with only one approved pack | BLOCK: character_reference_incomplete |
| P14 | All checks valid in a mocked fixture | PASS_PREFLIGHT; mock only, zero network/provider calls |

## Logging and security rules

- Log only the decision code, non-secret manifest identifiers, and elapsed preflight time.
- Never log bearer headers, access-token values, image bytes, signed asset URLs, or private provider credentials.
- Disable shell tracing around any future secret-bearing command.
- Keep health/auth checks separate from preflight and generation.
- A successful preflight is not proof of visual quality; it only authorizes one specifically budgeted test request.
- No automatic retries or provider failover. A new attempt requires a new explicit budget authorization.

## Release gates after preflight

A successful mocked preflight does not approve a character or a clip. After the user approves exact reference packs, the first real test must be one neutral single-character portrait. Compare face geometry, hairline, eyes, nose, mouth, jaw, neck transition, skin texture, and natural anatomy against the approved reference. Video tests remain blocked until still-image identity checks pass.

Every output must then pass the existing Character Realism & Video QA Protocol. Any hard failure blocks promotion, regardless of average score.

## Current disposition

- LUNA candidate 002: provisional only; no exact-ID approval.
- LEO: no approved canonical reference pack.
- Image/video generation: blocked.
- Existing legacy proof workflows: do not run as-is; see `IMAGE_VIDEO_PIPELINE_AUDIT_2026-11-30.md`.
- This specification is documentation-only and must not be interpreted as an implementation or a production safety control until corresponding code and tests exist.
