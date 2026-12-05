# Private R2 provisioning for LUNA assets

## Why this is a manual prerequisite

The Worker already implements authenticated `asset_put`, `asset_get`,
`character_anchor_approve`, and `character_anchor_get`. All four are
fail-closed when `env.LUNA_ASSETS` is missing. The current `wrangler.toml`
does not declare an R2 bucket, and the repository does not contain an approved
bucket name. Do not invent a name or add a placeholder binding.

The Worker deployment workflow runs from `main` only. A change to
`wrangler.toml` on this draft PR will not deploy the Worker.

## Owner setup checklist

1. In the correct Cloudflare account, open **R2 Object Storage** and create
   one dedicated bucket for LUNA's private episode assets. Choose a unique
   bucket name and record it; the name is account-specific and must not be
   guessed in source code.
2. Keep the bucket private. Do not enable public bucket access, an
   `r2.dev` public URL, a custom public domain, or public object listing.
   The app must access objects only through the authenticated Worker.
3. Do not configure automatic deletion or lifecycle expiration for this
   bucket during the initial validation. Asset manifests and immutable
   character approvals must remain available together for readback and audit.
4. Add the R2 bucket binding to the Worker configuration using the exact
   binding name `LUNA_ASSETS` and the real bucket name created in step 1:

   ```toml
   [[r2_buckets]]
   binding = "LUNA_ASSETS"
   bucket_name = "REPLACE_WITH_THE_REAL_BUCKET_NAME"
   ```

   Replace the placeholder before committing. Never commit a literal
   placeholder. Do not add a preview binding to the production bucket.
5. Keep the existing `LUNA_ACCESS_TOKEN` as a Cloudflare Secret. It is
   separate from the R2 binding and must never be added to Wrangler variables,
   GitHub source, or the public Producer page.
6. Review the exact `wrangler.toml` diff and the Cloudflare account/bucket
   selection before deployment. The Worker deploy workflow is triggered by
   changes to `worker.js` or `wrangler.toml` on `main`; it does not deploy
   this draft PR. Do not merge this PR or dispatch a production deployment
   without the owner's explicit approval.

## Verification after the owner-approved deployment

Run these checks in order, without invoking image/video generation:

- Worker GET health remains successful and reveals no secret values.
- An authenticated `asset_put` with a small synthetic PNG succeeds and
  returns a server-generated manifest.
- Authenticated `asset_get` for that exact key returns the same bytes and
  passes server-side SHA-256, byte-length, and MIME-signature verification.
- A deliberately altered storage key, digest, or manifest is rejected.
- An authenticated `character_anchor_approve` with an incomplete checklist
  is rejected; a complete owner-reviewed record can be read back with
  `character_anchor_get`.
- Confirm the bucket contains only the expected private object and manifest
  sidecar, plus the approval JSON when one is intentionally created.
- Do not use a real LUNA/LEO photo for the first storage smoke test. Use a
  synthetic fixture, then inspect and approve real reference images manually
  only after the storage path is verified.

## Safety and cost boundary

This setup only enables private image-byte and manifest storage. It does not
provide image generation, video generation, biometric identity verification,
or automatic proof that a human inspected an image. Character-anchor approval
continues to mean an owner-declared visual review checklist; it does not
authorize episode/video generation. The separate trusted episode-QA gate
remains mandatory.

No R2 bucket has been created or bound by this document. No production
configuration, deployment, or paid AI quota is changed by this checklist.
