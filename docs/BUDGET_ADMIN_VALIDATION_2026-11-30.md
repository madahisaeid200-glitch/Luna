# LUNA budget administration validation module

Status: offline proposal validation only. No persistence or administrative endpoint.

## Implemented

- `diagnostics/generation-budget-admin.cjs` validates a proposed one-shot budget against an explicitly supplied trusted registry and policy.
- It requires one exact APPROVED candidate, matching approval record, matching source lineage, exact digest, allowlisted provider/model, a bounded cost ceiling, short expiry, a non-empty actor label supplied by its caller, and unique budget/request IDs.
- **The actor label is not authentication.** This validator accepts a caller-supplied string and does not establish who supplied it or whether that person is authorized. A trusted adapter must obtain the principal from a verified platform identity boundary (for Preview, the same Worker invocation's Cloudflare Access context), enforce an explicit allowlist, and only then pass the derived actor label.
- It builds an ACTIVE revision-1, max_requests-1 record and a non-secret audit proposal.
- The same module validates a monotonic ACTIVE-to-REVOKED proposal using an exact expected revision, actor, and reason. The actor value remains an assertion from the caller, not proof of authentication.
- Unknown provisioning or revocation fields, malformed current records, duplicate IDs, stale revisions, consumed/revoked records, mismatched evidence, invalid clocks, and out-of-policy values fail closed. Revocation metadata is trimmed and bounded before the proposal is built.

## Important boundary

These functions are pure validators. They do not authenticate an operator, read Cloudflare, write Durable Object storage, or guarantee uniqueness under concurrency. Their returned `record` and `audit` objects are proposals only. A future trusted out-of-band adapter must authenticate and authorize the operator, atomically persist the proposal, enforce compare-and-swap, and append audit events. Do not expose these helpers as public Worker routes.

The separate `diagnostics/preview-admin-access.cjs` helper validates a platform-provided Cloudflare Access identity against an explicit email allowlist, but it is not wired to these validators or to the Worker. Its tests mock `ctx.access`; they do not prove that a live Access application is configured.

## Current project data

The current example registry has no APPROVED candidate, no approval records, and no lineage records. Therefore it must fail provisioning. Test fixtures create synthetic approved records solely to exercise validation; they do not approve any real LUNA/LEO asset.

## Tests

- `node tests/generation-budget-admin.test.cjs`
- `node tests/preview-admin-access.test.cjs`

No Cloudflare namespace, binding, migration, provider, secret, or generation quota is accessed.

- Provisioning identifiers, SHA-256, character, operation, provider, model, and expiry require their intended primitive string types before validation; coercible objects/numbers are rejected.
- Revocation validates the complete ACTIVE record against an exact field allowlist and validates every required field type before producing a REVOKED proposal. Unknown persisted fields and malformed typed fields fail closed.
