# LUNA owner anchor admin (local CLI)

This utility provides the owner-only path for the Worker routes
`character_anchor_approve` and `character_anchor_get`. It runs locally in
Node.js 18+ and never places either credential in browser code or repository
files.

## Configure credentials locally

Set these three environment variables in your local shell (do not commit them,
paste them into chat, or put them in command-line arguments):

- `LUNA_WORKER_URL`: the Worker HTTPS URL.
- `LUNA_ACCESS_TOKEN`: the Producer/Worker access credential.
- `LUNA_OWNER_TOKEN`: a separate owner credential.

The Worker rejects missing or identical Producer and owner credentials. The
CLI checks that they are distinct before making a request. Configure the
`LUNA_OWNER_TOKEN` Worker Secret separately through your trusted Cloudflare
administrative session; do not expose its value in browser JavaScript.

## Approve a reference

First upload the image through the existing authenticated private asset upload
flow and retain its returned `manifest.storageKey`. Then run:

```sh
node scripts/owner-anchor-admin.mjs approve LUNA 'episodes/<episodeId>/assets/<assetId>/<sha256>'
```

Replace the example with the exact `storageKey` returned by the Worker. The
CLI derives the asset ID and digest from that key, asks the reviewer to confirm
all seven visual-review checks, and requires an exact typed confirmation that
includes the character, asset ID and SHA-256 before sending the request.

Only approve after personally viewing the exact image and checking face
appearance, hair/style, neck/body continuity, proportions, hands/anatomy,
lighting/image quality, and distinction between LUNA and LEO. If any check is
uncertain, answer no and no request is sent.

## Retrieve an approval

```sh
node scripts/owner-anchor-admin.mjs get LUNA <approvalId>
```

The retrieval command asks for an exact confirmation before sending the
request. The returned record is metadata only; this command does not download
or display the image.

## Safety boundary

- Requests carry both credentials in HTTPS headers; values are never printed.
- Approval is immutable and bound server-side to the verified asset manifest
  and current image bytes.
- This is a human review attestation, not biometric identity verification.
- Approval does not authorize or start image/video generation or publication.
- The CLI does not upload images, provision R2, configure Cloudflare secrets,
  or call any vision/generation provider.
- Do not use this utility until private R2 and the independent owner secret are
  provisioned and the Worker deployment includes these routes.
