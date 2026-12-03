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
2. The authenticated `asset_put`/`asset_get` routes are implemented. Configure the binding only after the private bucket is provisioned; uploads are limited to PNG/JPEG/WebP images under 8 MiB, and the Worker generates the asset ID and digest.
3. On every read, fetch bytes using the manifest's server-derived key and call
   Worker; enforce per-file and per-episode size limits; accept only supported
   media types; hash the received bytes; store the bytes and manifest.
4. Bind every scene QA result to the verified asset ID and SHA-256. Keep
   provider ID, exact model ID, assessment ID, and consent/license records in
   server-owned audit metadata.
5. Keep generation fail-closed until the full provenance, trusted QA, and
   explicit human approval flow is complete.

The Worker now reads POST JSON through a streaming byte counter with a 13,000,000-byte hard cap. A declared oversized Content-Length is rejected before parsing; requests without that header are still counted chunk by chunk, and oversized streams are cancelled. Malformed UTF-8/JSON is rejected without entering any route. The bounded-reader suite covers declared and streamed oversize, valid JSON, malformed JSON, and invalid UTF-8; the authenticated Worker route suite also exercises the reader and verifies the 413 response occurs before route dispatch.

No production Worker configuration or deployment is changed by this contract.

## R2 adapter contract (not yet wired to the Worker)

`diagnostics/server-asset-store.mjs` now provides a narrow adapter that
accepts an R2-compatible bucket object supplied by its caller. It writes the
image bytes under the content-addressed key, writes a JSON manifest sidecar,
and uses create-only conditional writes to prevent replacement of existing
objects. Cloudflare R2 returns `null` when a conditional `put()` fails; the
adapter handles that result explicitly. If sidecar persistence fails after
the byte object was created, it deliberately does not issue an unconditional
delete: a concurrent request may already depend on that object. This can
leave a non-addressable orphan for later reconciliation, which is safer than
deleting an object another request has adopted. Readback validates the
requested key, loads both objects, and recomputes size, MIME signature, and
SHA-256 before returning bytes to a caller.

The adapter is covered by an in-memory R2-compatible test double, including
conditional-create conflict handling, safe orphan behavior, corrupted-object rejection, malformed-key rejection,
and missing-object handling. It does **not** create a Cloudflare binding,
provision a bucket, expose upload routes, or make the registry operational.
The next integration step must wire it behind the existing authenticated
Worker boundary using a real private `LUNA_ASSETS` binding and deployment
configuration confirmed by the owner.
