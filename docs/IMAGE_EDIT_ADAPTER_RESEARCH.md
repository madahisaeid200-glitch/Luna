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

## Next engineering task

Select and test a deterministic Cloudflare-Worker-compatible image resize implementation (including PNG/JPEG/WebP support and dimension validation) before changing the route. The resize must happen server-side after canonical SHA-256 verification. If no reliable Worker-compatible implementation is available, keep the route disabled rather than weakening identity integrity.
