# LUNA private reference R2 — Preview integration gate

Status: **CODE READY; PREVIEW RESOURCE NOT PROVISIONED / NOT CONNECTED**  
Scope: Preview only. This document records the implementation and the remaining Cloudflare setup; it does not create a bucket, bind a resource, or authorize visual generation.

## Current Worker implementation

The Worker now validates the server-side registry, exact candidate/approval/revocation/lineage records, and then retrieves the private R2 object through `env.LUNA_REFERENCE_ASSETS.get(key)`. It verifies object size (1 byte–20 MiB), `customMetadata.sha256`, checks the eight-byte PNG signature, reads the bytes, and independently recomputes SHA-256 using Web Crypto.

The current implementation intentionally supports **PNG assets only**. The key is derived server-side as:

`characters/{LUNA|LEO}/{candidate_id}/{sha256}.png`

The candidate's `asset_key` must exactly match this derived key. Unsupported extensions or arbitrary paths fail closed through the locator mismatch check. This PNG-only contract keeps the current implementation and registry fixtures consistent; adding JPEG/WebP requires an explicit code and test change.

Cloudflare exposes R2 to a Worker through an explicit bucket binding. The Worker can use `env.<binding>.get(key)` to retrieve an object and inspect its size and custom metadata. See the [R2 Workers API reference](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/) and [Workers bindings documentation](https://developers.cloudflare.com/workers/runtime-apis/bindings/).

## Preview runtime authentication — verified 2026-12-02

The deployed Preview Worker was tested over HTTP by the PR quality workflow:

- Preview GET health: HTTP 200, `ok=true`, `aiBinding=true`, `accessConfigured=false`.
- Preview POST with a deliberately invalid token: HTTP 503. The request was rejected before the authenticated handler; no generation or provider call occurred.
- Production GET health: HTTP 200, `accessConfigured=true`, `aiBinding=true`.
- Production POST with a deliberately invalid token: HTTP 401. The configured production secret rejected the dummy token.

This is expected because Cloudflare Worker Previews do **not** inherit Production settings. Preview secrets must be configured separately. Cloudflare documents Preview Base secrets and per-Preview secrets in its [Preview configuration guide](https://developers.cloudflare.com/workers/previews/configuration/).

To enable authenticated POST tests in Preview, provision a **separate Preview-only** secret named `LUNA_ACCESS_TOKEN` through the Worker's Settings → Variables and Secrets → Previews Base, or set it for this Preview using Wrangler:

`npx wrangler preview secret put LUNA_ACCESS_TOKEN --name <preview-name>`

The command prompts for the value. Do not put the value in Git, Wrangler config, PR comments, logs, or this document. Do not copy or expose the Production token. Changes to Previews Base apply to newly created Previews; an already active Preview needs its own secret or a fresh Preview deployment.

The current CI auth smoke intentionally accepts HTTP 503 when Preview has no secret: it proves the invalid token cannot enter the Worker. It does **not** mean Preview authenticated POST is ready.

## Required Preview-only resource

Before changing Wrangler configuration, provision a dedicated, empty Preview bucket in the Cloudflare account and record its exact bucket name. It must not be the Production bucket and must not contain Production assets.

Only after the dedicated bucket is confirmed should the Preview configuration declare an R2 binding named `LUNA_REFERENCE_ASSETS`. Do not add a guessed bucket name, use the Production bucket, or expose the bucket through a public custom domain.

## Required object contract

Each registry candidate must carry the exact private object locator:

`characters/{LUNA|LEO}/{candidate_id}/{sha256}.png`

The Worker rejects the asset unless all of the following hold:

1. The R2 binding exists and provides `get()`.
2. The locator exactly matches the server-derived character ID, candidate ID, and 64-character lowercase SHA-256 digest; no caller-supplied arbitrary path is accepted.
3. The object exists and has a non-zero size no greater than 20 MiB.
4. `customMetadata.sha256` equals the registry digest.
5. The Worker verifies the PNG file signature, reads the object bytes, and independently computes SHA-256 with Web Crypto; the computed digest equals the registry digest.
6. Any missing binding, missing object, metadata mismatch, invalid size, read error, unavailable crypto, or digest mismatch returns a distinct fail-closed error.
7. A successful byte verification is only a reference-integrity result. It does not authorize image/video generation, consume a budget, or call a provider.

## Preview test sequence still required

- Provision a dedicated, private, empty Preview R2 bucket.
- Add the `LUNA_REFERENCE_ASSETS` binding to the Preview environment only, using the exact confirmed bucket name.
- Use a disposable PNG test object with a known digest and matching custom metadata.
- Verify the exact object key and digest succeed against the actual Preview binding.
- Verify missing bucket binding, missing object, wrong metadata, non-PNG bytes (even under a `.png` key), tampered bytes, unsupported extension, path mismatch, zero-byte object, and object larger than 20 MiB all fail closed.
- Verify image, source-linked edit, and image-to-video requests still return HTTP 423 and invoke no AI binding or external provider.
- Verify Production configuration and resources are unchanged.

## Current blockers and explicit non-actions

- No dedicated Preview R2 bucket name or resource identifier has been verified.
- No `LUNA_REFERENCE_ASSETS` binding exists in `wrangler.toml`.
- Offline tests prove the code path against mocks; they do not prove a real R2 object has been stored or read.
- No R2 bucket was created, no Cloudflare account settings were changed, and no Production deployment was performed as part of this work.
- Character approval remains pending; generation remains locked regardless of the outcome of storage verification.

## Next safe action

Provision a dedicated empty Preview R2 bucket in Cloudflare, then record its exact bucket name (not credentials). Only then should the Preview-only binding be added and tested. Do not bind Production or deploy a Production change.
