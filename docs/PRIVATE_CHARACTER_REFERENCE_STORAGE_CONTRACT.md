# Private character-reference asset storage contract

Status: implementation contract and offline adapter only. No live R2 bucket has been created or bound by this change.

## Storage boundary

- Bind one dedicated private Cloudflare R2 bucket as `LUNA_REFERENCE_ASSETS` only after a separately reviewed Preview deployment.
- Do not enable an R2 public development URL or public custom domain for this bucket.
- The Worker receives only the bucket binding; clients never receive bucket credentials or direct object URLs.
- The runtime resolver accepts only content-addressed keys in this exact shape:
  `characters/{LUNA|LEO}/{candidate-id}/{sha256}.{png|jpg|jpeg|webp}`.
- The object custom metadata must contain `sha256` matching the digest embedded in the key.
- The resolver checks the actual object bytes later through SHA-256 against the approved registry digest. Metadata is not treated as proof of byte integrity.

## Write and retention policy

- Uploads are an administrative operation, not a public Worker route.
- The public Worker exposes no put, delete, overwrite, list, or arbitrary-key read endpoint.
- Candidate bytes are addressed by their digest; a changed image requires a new digest and a new candidate/approval record.
- Storage operators must prevent overwriting or deleting approved objects through bucket permissions and retention/versioning controls appropriate to the account. Content-addressed naming alone is not cryptographic immutability.
- Do not copy provisional LUNA/LEO files into the approved namespace. Current candidates remain experimental/provisional.

## Runtime verification sequence

1. Read the server-side registry and validate the candidate, approval, revocation state, and source lineage.
2. Require an exact private locator and a 64-character lowercase SHA-256 digest.
3. Read only that key from the private R2 binding.
4. Reject missing, malformed, empty, or oversized objects.
5. Check object metadata digest against the digest in the locator.
6. Hash the exact returned bytes with Web Crypto SHA-256 and compare with the approved registry digest.
7. Pass the same verified byte buffer onward only after a separately authorized generation-budget gate is implemented.

A digest match establishes byte integrity only. It does not establish face identity, visual quality, lineage, consent, or generation authorization.

## Offline implementation

- `diagnostics/private-r2-reference-resolver.cjs` adapts a private R2-like binding to a strict key resolver.
- `diagnostics/character-reference-asset-verifier.cjs` verifies actual bytes.
- `tests/private-r2-reference-resolver.test.cjs` and `tests/character-reference-asset-verifier.test.cjs` run with local fixtures and mocks.
- These tests do not contact Cloudflare, create a bucket, upload assets, or invoke any image/video provider.

## Explicit blockers

- No live `LUNA_REFERENCE_ASSETS` binding has been provisioned or verified.
- The Worker currently does not call the resolver/verifier; runtime integration is a separate change that must preserve the existing hard generation lock.
- No approved LUNA or LEO reference pack exists yet.
- No generation budget authorization is connected to visual generation.
- No provider call or paid quota use is permitted as part of this contract.
