# LUNA image-edit adapter research — 2026-12-15

## Decision

Do not re-enable the existing `image_edit` route by simply removing its fail-closed guard. The current route's dormant implementation accepts a browser-supplied image and calls FLUX.2 Klein 4B, but that is not yet a safe canonical-identity pipeline.

## Verified provider facts

- Cloudflare Workers AI model: `@cf/black-forest-labs/flux-2-klein-4b`.
- Cloudflare documents this model as image generation plus editing, with up to four reference images.
- The Worker binding requires multipart input. The reference field must be named `input_image_0`; the prompt field is `prompt`.
- Cloudflare's documented multi-reference guidance says all reference images must be smaller than 512×512 pixels.
- The model has a fixed four-step inference process.
- Cloudflare's current Workers AI free allocation is 10,000 Neurons/day, resetting at 00:00 UTC. Usage beyond that allowance fails on Workers Free; on Workers Paid, excess use is billable. This is a daily shared allowance, not a promise of remaining quota.
- Current published unit pricing for FLUX.2 Klein 4B: 5.37 Neurons per 512×512 input tile and 26.05 Neurons per 512×512 output tile.

Official references:
- https://developers.cloudflare.com/changelog/post/2026-01-15-flux-2-klein-4b-workers-ai/
- https://developers.cloudflare.com/workers-ai/models/flux-2-klein-4b/
- https://developers.cloudflare.com/workers-ai/platform/pricing/

## Current LUNA candidate-image dimensions

The six individual candidate files currently inventoried in the project library are all larger than the model's documented reference limit:

| Candidate | Dimensions |
|---|---:|
| Professional Studio Headshot.png | 1086×1448 |
| Elegant Studio Beauty Portrait.png | 1199×1312 |
| Elegant Luna Portrait with White Roses.png | 1312×1199 |
| Cinematic Portrait in Black Attire.png | 1086×1448 |
| Refined Portrait in a Sophisticated Study.png | 1086×1448 |
| Relaxed Portrait in a Modern Lounge.png | 1312×1199 |

These are unverified candidates, not approved canonical identities.

## Required safe implementation

1. Keep the full-resolution approved canonical image immutable in private R2.
2. Load it server-side from the canonical pointer and verify SHA-256 before any provider call.
3. Create a deterministic server-side derivative below 512×512. Do not accept a client-supplied derivative as authoritative.
4. Persist the derivative privately with its own SHA-256 and metadata linking it to the exact canonical asset ID, canonical hash, and pack version.
5. Send only those verified derivative bytes to FLUX.2 Klein 4B through the documented multipart binding.
6. Persist the returned image privately and record its provider/model/job metadata, prompt, source derivative hash, canonical version, and result hash.
7. Keep every generated result `UNVERIFIED_DERIVATION`; only a human-approved candidate may become canonical.
8. Add mocked tests for exact canonical load, resize dimensions, hash lineage, provider input bytes, quota errors, malformed output, and failure-without-fallback. Then perform one controlled live test only after the R2 bucket and Worker setup are ready.

## Current status

- The Worker `image_edit` route remains intentionally fail-closed with `IDENTITY_PIPELINE_NOT_READY`.
- The existing dormant code must not be enabled as-is: it accepts client image bytes and has no trusted resize/lineage stage.
- No canonical LUNA or LEO portrait has been approved.
- No image-generation call was made during this research.
- No Cloudflare quota was consumed by this research.
- No deployment or paid provider was used.

## Resize implementation investigation

### Preferred free-path candidate: jSquash

- The upstream project explicitly targets Browser and Web Worker runtimes, including Cloudflare Workers, and states that it avoids dynamic code execution that Cloudflare disallows.
- It provides separate PNG, JPEG, and WebP decoders, plus a WASM-based resize package.
- The Cloudflare Worker example requires explicit WASM module imports/initialization; this is not a drop-in dependency.
- The resize API accepts decoded ImageData and explicit width/height; the documented default algorithm is Lanczos3 and the default fit mode is stretch. Production code must instead preserve aspect ratio with contain/scale-to-fit logic and never stretch a portrait.
- The project repository currently has no root package.json/package-lock.json. Integrating jSquash therefore requires introducing a pinned build setup and a CI bundle check, not just adding imports to worker.js.
- Candidate pinned upstream package versions to evaluate: @jsquash/png 3.1.1, @jsquash/jpeg 1.6.0, @jsquash/webp 1.5.0, and @jsquash/resize 2.1.1. Verify exact package tarballs, exported entry points, WASM file paths, and compatibility together before committing a dependency lock.
- Official jSquash README and package references:
  - https://github.com/jamsinclair/jSquash
  - https://www.npmjs.com/package/@jsquash/png
  - https://www.npmjs.com/package/@jsquash/jpeg
  - https://www.npmjs.com/package/@jsquash/webp
  - https://www.npmjs.com/package/@jsquash/resize

### Rejected as default: Cloudflare image transformation subrequest

Cloudflare documents `fetch(url, { cf: { image: { fit: "scale-down", width, height } } })` for Worker image resizing, including workers.dev-hosted Workers. However, transformations are billed to the account that owns the Worker. This is not the default route while the project requirement is to prefer free quota and avoid unapproved charges:
- https://developers.cloudflare.com/images/optimization/transformations/transform-via-workers/

### Worker runtime constraint

Cloudflare Workers disallows dynamic WebAssembly compilation/instantiation from arbitrary buffers, so the jSquash WASM modules must be statically bundled/imported and initialized using the documented package pattern. A local Node unit test alone is not sufficient; CI must run a Wrangler dry-run bundle and a Worker-compatible test with the actual imported WASM modules:
- https://developers.cloudflare.com/workers/runtime-apis/web-standards/

## Next engineering task

Create a small isolated resize prototype with pinned jSquash packages and lockfile, statically import the required decoder/resize/encoder WASM assets, and add CI that runs both deterministic image fixtures (PNG/JPEG/WebP) and `wrangler deploy --dry-run`. Only after that passes should the code be integrated into the authenticated canonical-R2 path. Keep the production `image_edit` route disabled until this prototype and the canonical derivative lineage tests pass.