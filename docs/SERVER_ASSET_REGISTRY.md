# Server-owned LUNA episode asset registry contract

## Current state

The Worker has no configured R2/KV asset binding in `wrangler.toml`. Authenticated
`asset_put` and `asset_get` routes now exist behind the existing owner-token
and exact-origin checks, but both return HTTP 503 while `env.LUNA_ASSETS` is
absent. The existing Wan route still uploads a reference image directly to
the external Gradio service and is separately fail-closed by episode QA.
Therefore the registry is **not operational in the deployed Worker** until a
private R2 binding is provisioned and deployed. Do not claim assets are
durably stored or retrievable in production yet.

For the owner-controlled Cloudflare setup and post-deployment smoke-test sequence,
see [`R2_PROVISIONING_CHECKLIST.md`](./R2_PROVISIONING_CHECKLIST.md). This guide
does not create a bucket, choose its name, or deploy a binding.

## Manifest contract

`buildServerAssetManifest()` accepts only server-generated asset and episode
identifiers plus the exact bytes received by a trusted server. It computes
SHA-256 itself, validates the binary signature against the MIME type, and
derives a content-addressed storage key. It never trusts a browser-provided
digest, object key, timestamp, or provider result.

`verifyServerAssetBytes()` recomputes byte length and SHA-256 from bytes read
back from trusted storage and rechecks the binary signature before any QA
provider is allowed to inspect the asset.

Video is deliberately rejected by this initial helper. A production video
asset path must first add a trusted decoder, media limits, duration/dimension
validation, and server-generated frame digests; browser-supplied frame hashes
are not evidence.

## Required production integration

1. Provision a private Cloudflare R2 bucket and bind it to the Worker as
   `LUNA_ASSETS`. No bucket name or binding is assumed by this change.
2. The authenticated `asset_put`/`asset_get` routes are implemented. Uploads
   accept PNG/JPEG/WebP images under 8 MiB; the Worker generates the asset ID,
   timestamp, digest, and storage key. Client-supplied values are ignored.
3. On every read, fetch bytes using the manifest's server-derived key and call
   `verifyServerAssetBytes()`. Never accept a raw external Gradio upload path
   as a durable asset reference.
4. Bind every scene QA result to the verified asset ID and SHA-256. Keep
   provider ID, exact model ID, assessment ID, and consent/license records in
   server-owned audit metadata.
5. Keep generation fail-closed until the full provenance, trusted QA, and
   explicit human approval flow is complete.

The Worker now reads POST JSON through a streaming byte counter with a 13,000,000-byte hard cap. A declared oversized Content-Length is rejected before parsing; requests without that header are still counted chunk by chunk, and oversized streams are cancelled. Malformed UTF-8/JSON is rejected without entering any route. The bounded-reader suite covers declared and streamed oversize, valid JSON, malformed JSON, and invalid UTF-8; the authenticated Worker route suite also exercises the reader and verifies the 413 response occurs before route dispatch.

No production Worker configuration or deployment is changed by this contract.

## R2 adapter and Worker route contract

`diagnostics/server-asset-store.mjs` provides the narrow R2 adapter used by
the authenticated Worker routes. It writes image bytes under the
content-addressed key, writes a JSON manifest sidecar, and uses create-only
conditional writes to prevent replacement of existing objects. Cloudflare
R2 returns `null` when a conditional `put()` fails; the adapter handles that
result explicitly. If sidecar persistence fails after the byte object was
created, it deliberately does not issue an unconditional delete: a concurrent
request may already depend on that object. This can leave a non-addressable
orphan for later reconciliation, which is safer than deleting an object
another request has adopted. Readback validates the requested key, loads both
objects, and recomputes size, MIME signature, and SHA-256 before returning
bytes to the Worker.

The authenticated `asset_put` route accepts a PNG/JPEG/WebP data URL, caps
decoded image bytes at 8 MiB, generates a fresh asset ID and timestamp, and
returns the server-computed manifest. The authenticated `asset_get` route
accepts only a storage key that passes the adapter's strict path validation,
re-verifies the stored bytes, and returns a data URL. Before reading object bodies,
the adapter rejects manifest sidecars over 16 KiB, manifest-declared image sizes
over 8 MiB, and R2 object sizes that do not exactly match the manifest; this
prevents an oversized/corrupt object from being fully loaded into Worker memory.
Both routes return 503
when `LUNA_ASSETS` is absent. Neither route is live in the deployed Worker
until a private bucket binding is provisioned and deployed.

The adapter and Worker routes are covered by in-memory R2-compatible tests,
including conditional-create conflicts, safe orphan behavior, corrupted
object rejection, malformed-key rejection, missing objects, client metadata
forgery, MIME/signature mismatch, invalid episode IDs, and missing storage
binding. These tests do not contact a real bucket or external AI provider.


## Read-only orphan inventory audit

`diagnostics/asset-orphan-audit.mjs` now includes a bounded R2 listing
collector in addition to the pure inventory classifier. It follows R2
pagination using the returned cursor, restricts listing to the `episodes/`
prefix, detects repeated/missing cursors and malformed pages, and stops if
the inventory exceeds the configured maximum (never more than 10,000 items).
A failed or incomplete listing returns an error status rather than a partial
inventory report. The resulting report separates complete byte/manifest
pairs, orphaned bytes, orphaned manifests, and unrecognized keys.

This is a read-only diagnostic building block. It is not connected to a
Worker route, does not delete or repair objects, and has only been exercised
against offline R2-compatible mocks. A real inventory audit still requires
the private `LUNA_ASSETS` R2 binding to be provisioned and explicitly enabled
in a controlled operational workflow.


## Human-reviewed LUNA / LEO character anchors

A new offline contract, `diagnostics/character-anchor-approval.mjs`, defines
how a verified image can become a candidate character anchor. It accepts only
a server-side asset read result marked valid, binds the approval to the exact
asset ID, episode ID, storage key and SHA-256, and requires an explicit
`APPROVE` decision plus a complete review checklist covering face appearance,
hair/style, neck/body continuity, body proportions, hands/anatomy, lighting,
and character distinctness. LUNA and LEO approvals are separate records.

The approval record is immutable and explicitly keeps
`identityVerified: false`, `biometricRecognitionPerformed: false`,
`generationAuthorized: false`, and `generationStarted: false`. It is not
a face-recognition system and does not infer that two images depict the same
person. A human must visually inspect the exact retrieved image before
approving it.

The contract is now wired to the authenticated Worker approval/readback
routes described below. When a private `LUNA_ASSETS` binding is configured,
the Worker re-reads the uploaded image through the integrity-verifying asset
store and persists the immutable approval record in R2 using a create-only
conditional write. Without that binding, both routes return 503 and no
approval is persisted. The checklist flags remain owner-declared statements,
not independent proof that the review happened; an actual human must inspect
the exact image before submitting the checklist.


Persisted approval records must be revalidated with
`verifyCharacterAnchorApproval()` after loading from storage. The verifier
checks the approval decision, owner-role marker, complete checklist, immutable
safety flags, canonical timestamp, and exact asset ID / episode ID / storage
key / MIME / SHA-256 match against a fresh integrity-verified asset read.
A stored JSON record is not trusted merely because it exists in R2.


## Authenticated character-anchor approval routes

The Worker now exposes two additional owner-authenticated POST modes when the private
`LUNA_ASSETS` R2 binding is configured:

- `character_anchor_approve`: accepts a character (`LUNA` or `LEO`), an explicit
  `APPROVE` decision, a previously issued asset storage key, and the complete owner
  review checklist. The Worker re-reads and integrity-verifies the image bytes,
  generates the approval ID and timestamp itself, and writes the approval JSON to
  `character-anchors/<character>/<approvalId>.approval.json` using a create-only
  conditional R2 write. A client cannot choose the approval ID or record path.
- `character_anchor_get`: loads a bounded approval record, checks its requested
  character and approval ID, re-reads the exact referenced image through the
  verified asset store, and runs `verifyCharacterAnchorApproval` before returning
  the limited approval metadata.

Both routes inherit the existing exact-origin and owner-token POST boundary. Missing
R2 configuration returns 503. Approval records are not overwritten. Persisted JSON
is treated as untrusted and tampering or an asset digest mismatch is rejected.

This is an owner-declared visual review checklist, not proof that the image actually
matches the intended person or character. The routes do not perform face recognition,
biometric identity verification, pixel analysis, or AI generation. Both route responses
explicitly preserve `identityVerified=false`, `biometricRecognitionPerformed=false`, and
`humanReviewRequired=true`. Approval keeps `generationAuthorized=false` and
`generationStarted=false`; video generation remains locked behind the separate trusted
episode-QA gate.

The Worker routes are covered by in-memory R2 integration tests, including owner
authentication before storage access, missing storage, incomplete checklist,
successful approval/readback, and tampered-record rejection. The repository's
`wrangler.toml` still has no R2 bucket binding, so these routes are not operational
in deployed environments until an owner provisions and binds the private bucket.
No production deployment or real R2 write is implied by these tests.
