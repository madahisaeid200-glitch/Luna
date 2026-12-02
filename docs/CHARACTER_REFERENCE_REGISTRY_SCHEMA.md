# LUNA + LEO Character Reference Registry

Date: 2026-11-30  
Status: schema, offline example, and Worker-side lookup implementation in the draft branch; no KV binding is configured and production is untouched.

## Security boundary

The registry is the future source of truth for exact reference approval. Browser-supplied fields such as `reference_status: APPROVED` are untrusted claims and must never authorize a visual operation. A Worker must load the authoritative record from a server-controlled binding, validate the exact candidate ID and SHA-256, confirm the approval and lineage records, and reject revoked or mismatched records before contacting any image/video provider.

A structurally valid registry returns `REGISTRY_VALID_GENERATION_NOT_AUTHORIZED`; it is not a generation permit. The Worker may verify an exact approval, but still blocks all generation pending a separate budget authorization. The current example intentionally has no approval records, no lineage records, and no LEO candidate.

## Version 1 envelope

- `schema_version`: integer, currently 1.
- `revision`: positive integer, monotonically increased for every registry mutation.
- `updated_at`: ISO-8601 UTC timestamp.
- `environment`: descriptive label; the checked-in example is never a runtime source.
- `candidates`: array of immutable candidate records. Arrays are used so duplicate IDs can be detected.
- `approvals`: append-only approval/revocation evidence.
- `lineage`: source provenance records.

### Candidate record

Required: `character_id` (`LUNA` or `LEO`), unique `candidate_id`, `sha256` (64 lowercase hex characters when known), `status`, `approval_record_id`, `source_lineage_id`.

Allowed statuses: `EXPERIMENTAL`, `APPROVED`, `REJECTED`, `SUPERSEDED`, `REVOKED`. A null digest is allowed only for an unverified asset and can never be approved. An APPROVED candidate must reference exactly one matching approval and one matching lineage record.

### Approval record

Required: unique `approval_record_id`, `status` (`APPROVED` or `REVOKED`), `character_id`, `candidate_id`, exact `sha256`, `approved_by`, `approved_at`. Revocation is append-only: preserve the original approval and add `revoked_at` plus a reason in a new revocation event/record; runtime must treat any current revocation as a hard block. Never edit an approval to silently change its candidate or digest.

The only acceptable approval evidence is an explicit user decision tied to the exact candidate ID and SHA-256. General positive feedback, visual similarity, assistant preference, or a filename is insufficient.

### Lineage record

Required: unique `lineage_id`, `character_id`, `candidate_id`, `operation`. Allowed operations: `original_capture` or `source_linked_edit`. An `original_capture` must not declare a parent. A `source_linked_edit` must include `parent_candidate_id` and a valid `parent_sha256`; the registry validator must resolve exactly one parent candidate with the same character ID and matching digest, and reject self-parenting, missing parents, cross-character parents, or digest mismatches. The lineage record must be bound to the child candidate's own lineage ID. A derived image also requires verifiable generation/edit metadata. A generated image without source-linked provenance cannot be used to establish an identity-preserving alternate angle.

## Worker-side lookup implementation (draft branch)\n\nThe Worker now contains a server-authoritative KV lookup contract for `registry:v1`. It validates exact character/candidate/digest/approval/lineage matches and rejects malformed, missing, duplicate, mismatched, or revoked records before any visual provider route. Runtime tests exercise absent binding, malformed registry, valid-but-unbudgeted approval, digest mismatch, revocation, lineage mismatch, duplicate candidate IDs, and all three visual operations.\n\nEven when the registry record verifies, the Worker deliberately returns `GENERATION_BUDGET_AUTHORIZATION_REQUIRED` with HTTP 423. No budget authorization is implemented in this branch; a valid identity reference cannot spend provider quota. The KV binding is not present in `wrangler.toml`, so the live Preview Worker does not have a registry configured.\n\n## Runtime lookup contract (future preview-only milestone)

1. A dedicated Cloudflare KV binding named `LUNA_CHARACTER_REFERENCE_REGISTRY` may be introduced only after an explicit preview-environment setup review. It is not present in the current `wrangler.toml`.
2. Store a single versioned registry document under a fixed key such as `registry:v1`; the Worker reads it server-side. Do not accept registry objects from the browser.
3. Fail closed if the binding is absent, the document is missing/malformed, revision is stale, duplicate IDs exist, or any candidate/approval/lineage/revocation check fails.
4. For each visual request, require character ID, candidate ID, exact digest, approval record ID, source lineage ID, allowed operation, and a bounded one-request budget. Resolve each against the server-loaded registry; ignore any client-supplied status.
5. Check revocation and expiry on every request. Do not cache approvals across requests until cache invalidation semantics are designed and tested.
6. Only after the server-side check passes may the Worker reach the provider route. A separate cost gate and explicit generation authorization remain required; registry approval alone does not authorize spending.
7. Preview-only integration must use a distinct preview binding and a test registry. Production binding creation, migration, deployment, and any media generation require separate explicit authorization.

## Current inventory state

The offline example file records the known 2026-11-30 LUNA candidates with their known hashes and private Library locators. Every one remains EXPERIMENTAL or REJECTED. No LEO candidate is registered. There are zero approval records and zero verified lineage records. No private image bytes are committed to this repository.

## Validation

Run:

```sh
node tests/character-reference-registry.test.cjs
node tests/character-reference-preflight.test.cjs
```

A passing schema test proves only that the offline data is structurally consistent. It does not approve any character, configure KV, unlock a Worker route, or authorize image/video generation.
