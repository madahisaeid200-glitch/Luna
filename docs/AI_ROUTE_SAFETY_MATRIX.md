# LUNA AI route safety and readiness matrix

This document describes the Worker routes on the `feat/luna-episode-qa-contract` branch. It is an implementation inventory, not a claim that external providers, storage, or production generation have been validated live.

## Route matrix

| Route | External service / model path | Quota or data exposure | Current safeguard / status |
|---|---|---|---|
| `ping`, `image_ping` | None | No model inference; synthetic image ping only | Authenticated diagnostics. No AI quota is used. |
| `episode_qa` | None | No model inference | Server-owned readiness only. Always returns `REVIEW` until trusted vision and video assessment are implemented. Client flags are ignored. |
| `asset_put`, `asset_get` | Private Cloudflare R2 binding | Stores/retrieves submitted image bytes if a real binding exists | Requires `LUNA_ASSETS`; byte integrity is checked. Binding presence is diagnostic only; the real read/write round-trip remains unverified and is an independent QA blocker. |
| `character_anchor_approve`, `character_anchor_get` | Private Cloudflare R2 binding | Stores/retrieves owner review records | Requires verified stored assets and explicit owner checklist. This is human review metadata, not biometric identity verification or generation authorization. |
| `tts` | TTS.ai / Kokoro public service path | Sends speech text to the speech provider; no Cloudflare Workers AI neurons | Authenticated route with bounded text length. No claim of provider retention policy is made here. |
| `director` | Configured external chat providers or Cloudflare Workers AI | Sends screenplay text and character context to the selected model; Cloudflare AI may use account quota | Authenticated route; output is a planning document, not a rendered image/video. |
| `production` | Configured external chat providers or Cloudflare Workers AI | Sends screenplay text and character context to the selected model; Cloudflare AI may use account quota | Authenticated route; output is a production pack, not a rendered image/video. |
| `analyze_image` | Public Murakumo Qwen3-VL; Cloudflare Workers AI fallback | Sends compressed candidate/reference images and prompt to a third-party vision service; fallback may consume Cloudflare AI quota | Producer asks for explicit session consent and Worker requires `externalImageTransferApproved: true`. Result is explicitly advisory/unverified; it cannot pass trusted scene QA or authorize generation. |
| `image_edit` | Cloudflare Workers AI Flux.2 Klein | Sends the reference image and edit prompt to Cloudflare Workers AI; may consume account quota | Authenticated route, requires AI binding, bounded image/prompt and at most two attempts. Preview intentionally has no AI binding. |
| `image` | Cloudflare Workers AI Flux Schnell, then public Murakumo Hokusai, then Pollinations fallback | May consume Cloudflare AI quota; fallback services receive the image prompt | Authenticated route with bounded prompt and provider attempts. A successful image is not QA-approved; it does not unlock video. |
| `video` | Hugging Face Wan 2.2 Space if ever unlocked | Would upload a reference image and prompt to an external service and may use its GPU quota | Currently blocked before upload by the server-owned episode QA gate, which remains `REVIEW`. |
| `video_health` | Hugging Face Space metadata endpoint | Metadata request only; no GPU generation | Health probe only. Does not prove generation availability or start a job. |

## Important interpretation

- A browser-side button click is not proof that an external provider is trustworthy, that an image depicts the intended character, or that a scene is production-ready.
- The advisory vision route is useful for human feedback only. It is not face recognition, biometric identity verification, or trusted automated QA.
- `firstSceneQaPassed` must remain false for advisory-only reports. The trusted scene QA contract requires server-verified media evidence and human-review policy; it is not currently wired to a trusted provider.
- The server episode gate deliberately keeps automatic production and video generation locked. Do not weaken it merely to make a demo appear complete.
- AI generation routes (`director`, `production`, `image`, `image_edit`, and `tts`) are separate from the episode gate. Use them only when the owner intentionally requests the corresponding operation and understands that external providers or account quotas may be involved.
- Never send private or personally identifying photos to anonymous/keyless providers. Current LUNA/LEO tests should use fictional character assets only.
- Do not claim R2 is ready based only on the presence of a binding. A real synthetic write/read round-trip and byte/hash verification are required.
- Do not merge this draft PR or deploy the production Worker without the repository owner's explicit approval.

## Current release blockers

1. Provision a private R2 bucket and bind it as `LUNA_ASSETS`; do not commit a placeholder bucket name.
2. Verify a synthetic PNG write/read round-trip in the deployed Worker, including exact bytes, SHA-256, MIME type, and tamper rejection.
3. Implement or select a genuinely trusted vision assessment provider and connect it to `diagnostics/vision-qa-adapter.mjs`; do not promote third-party model prose to trusted evidence.
4. Implement trusted video decoding/temporal assessment before enabling video generation.
5. Keep the current fail-closed gate until all required evidence paths are operational and reviewed.

## Validation boundary

The GitHub Actions checks associated with this branch are offline tests, syntax checks, read-only Worker health/auth probes, and secret-binding-name audits. They do not perform real AI image/video generation, external image analysis, R2 writes, biometric recognition, or production deployment.
