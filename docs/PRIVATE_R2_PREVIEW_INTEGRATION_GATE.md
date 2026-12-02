# LUNA private reference R2 — Preview integration gate

Status: **CODE READY; PREVIEW R2 RESOURCE NOT PROVISIONED / NOT CONNECTED**  
Scope: Preview only. This document is a setup and verification contract; it does not create a bucket, bind a resource, or authorize visual generation.

## Why the Worker must fail closed

The Worker now checks registry metadata (candidate, approval, revocation, and lineage), reads the exact private R2 object, validates its size and SHA-256 custom metadata, and independently recomputes SHA-256 from the stored bytes. A successful reference-integrity check still returns HTTP 423 because the separate generation-budget authorization gate is intentionally not connected.

Cloudflare exposes R2 to a Worker through an explicit bucket binding. The Worker can use `env.<binding>.get(key)` to retrieve an object and inspect its size and custom metadata. See the [R2 Workers API reference](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/) and [Workers bindings documentation](https://developers.cloudflare.com/workers/runtime-apis/bindings/).

## Required Preview-only resource

Before changing Wrangler configuration, provision a dedicated, empty Preview bucket in the Cloudflare account and record its exact bucket name. It must not be the Production bucket and must not contain Production assets.

Only after the dedicated bucket is confirmed should the Preview configuration declare an R2 binding named `LUNA_REFERENCE_ASSETS`. Do not add a guessed bucket name, use the Production bucket, or expose the bucket through a public custom domain.

## Required object contract

Each registry candidate must carry an exact private object locator:

`characters/{LUNA|LEO}/{candidate_id}/{sha256}.png`

The Worker must reject the asset unless all of the following hold:

1. The R2 binding exists and provides `get()`.
2. The locator is derived from the exact registry character ID, candidate ID, and 64-character lowercase SHA-256 digest, with the `.png` extension currently enforced by the Worker; no URL or caller-supplied arbitrary path is accepted.
3. The object exists and has a non-zero size no greater than 20 MiB.
4. `customMetadata.sha256` equals the registry digest.
5. The Worker reads the object bytes and independently computes SHA-256 with Web Crypto; the computed digest equals the registry digest.
6. Any missing binding, missing object, metadata mismatch, invalid size, read error, unavailable crypto, or digest mismatch returns a distinct fail-closed error.
7. A successful byte verification is only a reference-integrity result. It does not authorize image/video generation, consume a budget, or call a provider.

## Preview test sequence

- Use a disposable test object with a known digest and matching custom metadata.
- Verify the exact object key and digest succeed.
- Verify missing bucket binding, missing object, wrong metadata, tampered bytes (including same-size tampering), unsupported/non-PNG locator, path traversal, zero-byte object, and object larger than 20 MiB all fail closed. Expand the automated edge-case matrix before treating the full list as covered.
- Verify image, source-linked edit, and image-to-video requests still return HTTP 423 and invoke no AI binding or external provider.
- Verify Production configuration and resources are unchanged.
- Keep the bucket private; do not add public read, public upload, list, or delete routes.

## Current blockers and explicit non-actions

- No dedicated Preview R2 bucket name or resource identifier has been verified.
- No `LUNA_REFERENCE_ASSETS` binding exists in `wrangler.toml`.
- The Worker-side R2 retrieval and byte-hash verification code is present and covered by offline mocks; a real Preview R2 binding and object read have not been verified.
- No R2 bucket was created, no Cloudflare account settings were changed, and no deployment was performed as part of this work.
- Character approval remains pending; generation remains locked regardless of the outcome of this storage work.

## Next safe action

Provision a dedicated empty Preview R2 bucket in Cloudflare, then provide its exact bucket name (not credentials). Only then should the Preview binding be added and tested. Do not bind Production or deploy a Production change.
