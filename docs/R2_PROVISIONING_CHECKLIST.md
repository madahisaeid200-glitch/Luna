# Private R2 provisioning for LUNA assets

## Why this is a manual prerequisite

The Worker already implements authenticated `asset_put`, `asset_get`,
`character_anchor_approve`, and `character_anchor_get`. All four are
fail-closed when `env.LUNA_ASSETS` is missing. The current `wrangler.toml`
does not declare an R2 bucket, and the repository does not contain an approved
bucket name. Do not invent a name or add a placeholder binding.

The Worker deployment workflow runs from `main` only. A change to
`wrangler.toml` on this draft PR will not deploy the Worker.

## Mandatory environment separation

LUNA must use two distinct private R2 buckets: one for Cloudflare Worker
Previews and another for Production. Never bind a Preview to the Production
bucket, and never reuse the Production owner token in Preview.

Preview provisioning is the first phase. Production provisioning is a
separate later change that requires a distinct owner-confirmed bucket name
and explicit approval for the Production configuration and deployment.

## Preview owner setup checklist (first phase only)

1. In the correct Cloudflare account, open **R2 Object Storage** and create
   one dedicated bucket for LUNA Preview episode assets. Record its exact
   bucket name; do not guess or substitute a placeholder.
2. Keep the bucket private. Do not enable public bucket access, an
   `r2.dev` public URL, a custom public domain, or public object listing.
   The app must access objects only through the authenticated Worker.
3. Do not configure automatic deletion or lifecycle expiration during
   initial validation. Asset manifests and immutable character approvals
   must remain available together for readback and audit.
4. After the owner confirms the exact Preview bucket name, add only this
   Preview binding to `wrangler.toml`:

   ```toml
   [[previews.r2_buckets]]
   binding = "LUNA_ASSETS"
   bucket_name = "OWNER_CONFIRMED_PREVIEW_BUCKET"
   ```

   Replace the illustrative value with the exact confirmed name before
   committing. Do not add a top-level `[[r2_buckets]]` Production binding
   in this phase.
5. Configure a separate Preview `LUNA_ACCESS_TOKEN` as a Cloudflare Secret.
   Keep the Production token isolated. Never add either secret to Wrangler
   variables, GitHub source, the public Producer page, chat, or CI logs.
6. Protect public-by-default Preview URLs with Cloudflare Access where
   available, in addition to the Worker owner-token check.
7. Review the exact configuration diff and verify the Cloudflare account
   and Preview bucket selection before updating the branch Preview.
   Do not merge this Draft PR or dispatch a Production deployment.

## Preview verification (no generation)

Run these checks in order after the Preview binding and independent Preview
secret are configured:

- Worker GET health remains successful and reports
  `assetsConfigured: true`, without exposing secret values or bucket details.
- An authenticated `asset_put` with a small synthetic PNG succeeds and
  returns a server-generated manifest.
- Authenticated `asset_get` for that exact key returns the same bytes and
  passes server-side SHA-256, byte-length, and MIME-signature verification.
- A deliberately altered storage key, digest, or manifest is rejected.
- An authenticated `character_anchor_approve` with a missing or incorrect
  owner-only credential is rejected before any approval record is written.
  A complete review uses the server-configured owner ID (never a browser
  supplied reviewer ID) and can be read back with `character_anchor_get`.
- Confirm the objects exist only in the dedicated Preview bucket.
- Do not use a real LUNA/LEO photo for the first storage smoke test. Use a
  synthetic fixture, then inspect and approve real reference images manually
  only after the storage path is verified.

## Production phase (separate approval required)

Only after Preview storage and integrity checks pass:

1. Ask the owner to create a second, distinct private Production bucket.
2. Confirm its exact name and the Cloudflare Production account/environment.
3. Obtain explicit owner approval for a separate Production-only change.
4. Add the top-level `[[r2_buckets]]` binding to Production configuration
   using that exact name, while keeping the Preview binding pointed at its
   own separate bucket.
5. Review the exact diff and deployment target before any Production deploy.
   Do not merge or deploy as an implied consequence of Preview success.

## Safety and cost boundary

R2 setup only enables private image-byte and manifest storage. It does not
provide image generation, video generation, biometric identity verification,
or automatic proof that a human inspected an image. Character-anchor approval
continues to mean an owner-declared visual review checklist; it does not
authorize episode/video generation. The separate trusted episode-QA gate
remains mandatory.

No R2 bucket has been created or bound by this checklist. No production
configuration, deployment, or paid AI quota is changed by this checklist.
