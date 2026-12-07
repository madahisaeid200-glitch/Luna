# LUNA Scene Asset Ownership — v1 Contract

Status: pure contract and tests only; **not integrated with the Worker or persistent storage**.

## Request boundary

The future authenticated Producer request may contain exactly five opaque UUIDv4 identifiers:

- `episodeId`
- `sceneId`
- `sceneAssetId`
- `lunaAnchorAssetId`
- `leoAnchorAssetId`

It must not contain object keys, storage bucket names, owner IDs, digests, MIME claims, approval flags, QA scores, provider/model IDs, or authorization flags. The authenticated owner ID must be obtained from trusted Worker authentication context, not the request body.

## Trusted registry contract

`diagnostics/scene-asset-ownership-v1.mjs` is a pure validator. A future server adapter must load registry rows from a trusted private database and pass those rows to the validator. Each row must include a unique `assetId`, authenticated `ownerId`, `storageClass: "PRIVATE_PREVIEW"`, a server-assigned `role`, and a server-created private `objectKey`. Scene rows additionally bind `episodeId` and `sceneId`. Anchor rows must have role `LUNA_ANCHOR` or `LEO_ANCHOR` and `ownerApproved: true`.

The validator returns object keys only from matched server registry rows. It never reads a key from the client request. It rejects malformed IDs, duplicate asset IDs, unknown rows, cross-owner rows, cross-episode/scene substitution, wrong roles, unapproved anchors, non-private storage rows, duplicate registry IDs, and different IDs aliasing one object key.

## Explicit limitations

- The validator does not authenticate the caller, persist registry rows, generate identifiers, access R2, read bytes, calculate hashes, call a vision provider, or authorize generation/publication.
- A UUIDv4 format is a syntax constraint, not proof that an ID is random, unguessable, valid, or owned. IDs must be generated with a cryptographically secure server-side source and looked up in the authenticated owner's registry.
- Registry rows and object keys are trusted only if a future server adapter obtains them from a protected persistent store. A caller-supplied array is not a trust boundary.
- Until a private Preview storage binding and persistent ownership registry are configured and integrated, `episode_qa` must remain fail-closed with HTTP 503. Production remains untouched.
