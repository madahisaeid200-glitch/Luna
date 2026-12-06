# LUNA R2 Preview / Production isolation decision

## Decision

LUNA must use separate private R2 buckets for Worker Previews and Production.
A Preview must never bind to the Production asset bucket. The binding name
remains `LUNA_ASSETS` in both environments, while the bucket names differ.

Cloudflare Worker Previews have their own variables, secrets, and bindings.
The Wrangler `previews` block is the source of truth for Preview runtime
configuration. A Version URL is not an isolated Preview and must not be used
as a substitute for branch testing because it uses the version's configured
resources.

## Required configuration shape

After the owner creates and confirms both bucket names, the Wrangler file
should have this shape. These are illustrative placeholders only; do not
commit them as literal bucket names.

```toml
# Production resource
[[r2_buckets]]
binding = "LUNA_ASSETS"
bucket_name = "OWNER_CONFIRMED_PRODUCTION_BUCKET"

# Isolated branch / PR Preview resource
[[previews.r2_buckets]]
binding = "LUNA_ASSETS"
bucket_name = "OWNER_CONFIRMED_PREVIEW_BUCKET"
```

The two bucket names must be distinct. Both buckets remain private:
- no public bucket access;
- no public `r2.dev` URL;
- no public custom domain or object listing;
- no lifecycle deletion/expiration during initial validation.

Do not add either binding until the owner has confirmed the exact bucket
names and the Cloudflare account/environment selection.

## Secret isolation

`LUNA_ACCESS_TOKEN` remains a Cloudflare Secret and is never committed to
Wrangler configuration, GitHub, or Producer source.

The Preview must use a separate Preview secret value, not the Production
token. Configure it through Cloudflare's Preview secret configuration (for
example, `npx wrangler preview secret put LUNA_ACCESS_TOKEN --name <preview>`
or the approved Preview Base secret workflow). Never print, retrieve, or
paste either secret value into chat, CI logs, source control, or diagnostics.

Preview URLs are public by default. Protect Preview access with Cloudflare
Access where available, and keep the Worker owner-token check enabled.

## Safe validation sequence

1. Owner confirms the exact private Preview bucket name.
2. Owner confirms the exact private Production bucket name separately.
3. Review the Wrangler diff and verify the two bucket names differ.
4. Configure an independent Preview owner token as a Cloudflare Secret.
5. Deploy/update only the branch Preview; do not deploy Production.
6. Confirm Preview health reports `assetsConfigured: true` without exposing
   any secret or bucket contents.
7. Upload a tiny synthetic PNG through authenticated `asset_put`.
8. Read back the returned key through authenticated `asset_get` and verify
   exact bytes, SHA-256, byte length, and MIME signature.
9. Confirm the synthetic objects exist only in the Preview bucket.
10. Run malformed-key, tampered-object, and missing-object negative tests.
11. Keep episode QA at `REVIEW`; R2 availability alone never authorizes
    image/video generation.

Production R2 binding and Production deployment require a separate explicit
owner approval after Preview validation. Do not merge this Draft PR or
dispatch a Production deployment as part of the Preview smoke test.

## Current state

At the time this decision was recorded:
- no approved Preview bucket name is present in the repository;
- no approved Production bucket name is present in the repository;
- `wrangler.toml` has an empty `[previews]` block and no R2 bucket binding;
- the Worker routes deliberately return 503 when `LUNA_ASSETS` is absent;
- offline R2 adapter tests use an in-memory bucket and do not prove real R2
  connectivity.

This document does not create buckets, add bindings, set secrets, or deploy
any Worker.
