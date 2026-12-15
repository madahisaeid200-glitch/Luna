# LUNA AI endpoint setup — low-cost Cloudflare Workers AI

This setup uses Cloudflare Workers AI so you do not need an OpenAI API account or an OpenAI API key. The public GitHub Pages app must never contain provider secrets.

## 1. Open Cloudflare
1. Sign in to Cloudflare (create a free account if needed): https://dash.cloudflare.com/
2. Open **Workers & Pages** and open the existing Worker named `orange-firefly-6434` (the app is already configured to use it). Do not create a second Worker unless the existing one is unavailable.
3. The repository now deploys this Worker automatically through GitHub Actions whenever `worker.js` or `wrangler.toml` changes. Do not paste code manually for routine updates. The deployment workflow uses `wrangler.toml`, whose canonical Worker name is `orange-firefly-6434`.
   - File: https://github.com/madahisaeid200-glitch/Luna/blob/main/worker.js

## 2. Add the Workers AI binding
1. Open your new Worker and choose **Settings → Bindings** (the exact menu wording may vary).
2. Select **Add binding** and choose **Workers AI**.
3. Set the variable/binding name to exactly `AI`.
4. Save and deploy the Worker again. The binding name must be exactly `AI`.
5. Do not create an OpenAI API key or paste any key into the website. The default text model in the current code is `@cf/meta/llama-3.1-8b-instruct-fast`; it falls back to `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. The deployment file also declares the Workers AI binding as `AI`.

## 3. Configure the private LUNA access token

The updated Worker rejects every POST request unless the owner token is configured. This is intentional: CORS alone is not authentication.

1. Create a long random secret (at least 32 characters; preferably 32 random bytes encoded as hex) using a password manager or trusted local generator.
2. In Cloudflare, open **Workers & Pages → orange-firefly-6434 → Settings → Variables and Secrets** (menu wording may vary).
3. Add a secret named exactly `LUNA_ACCESS_TOKEN` and paste the generated value. Save it as a secret, not a plain-text variable.
4. Do not paste this value into GitHub, source code, chat, a URL, or browser storage.
5. Deploy the Worker only after the secret is saved. Until then, POST calls intentionally return HTTP 503.

## 4. Connect LUNA
1. Open https://madahisaeid200-glitch.github.io/Luna/producer.html
2. In **AI Connection**, paste your Worker URL, normally ending in `.workers.dev`.
3. Enter the private token in **توکن دسترسی خصوصی LUNA** and press **اعمال توکن برای این نشست**. The page keeps it in memory only; after a refresh, enter it again.
4. Press **Save connection**.
5. Enter an episode title and premise, choose the language and length, then press **Generate episode draft**. The status message should confirm that an AI-generated script was returned.

## 5. Quick diagnosis\n- Open the Worker URL directly in a browser. The updated Worker should return a minimal JSON response with `ok: true`; it no longer exposes provider bindings publicly. If you see `Use POST.` you are still running the older Worker code, so paste the current `worker.js` into Cloudflare and deploy.\n- If the connection test passes but generation fails, read the detailed error beside **AI Connection**. It may identify a model error or usage/quota issue.\n- The GitHub Pages workflow deploys the website. A separate GitHub Actions workflow deploys the Worker. Check the `Deploy LUNA AI Worker` run in GitHub Actions if Worker code was changed.\n\n## 6. Costs and limits
- Cloudflare Workers AI currently includes 10,000 Neurons per day on its free allocation. If you use up the allocation, requests may stop until the daily reset unless you enable paid usage. See https://developers.cloudflare.com/workers-ai/platform/pricing/
- Cloudflare Workers also has a free plan for the Worker endpoint. See https://developers.cloudflare.com/workers/platform/pricing/
- Usage limits and model availability can change; check the Cloudflare dashboard before relying on it for production.
- This endpoint generates scripts only. Image/video generation is a separate integration and may cost extra.
- Keep the Worker restricted to the LUNA site origin. Do not publish provider tokens or secrets in GitHub, the browser, or this public repository.

## 7. Automatic free-provider fallback

### Main screenplay generation

The Worker uses this order for short scripts:

1. Cloudflare Workers AI while its daily neuron allowance is available.
2. Optional configured provider keys (Mistral, NVIDIA, Groq, Gemini, or OpenRouter), if present.
3. OVHcloud AI Endpoints anonymous mode using `Meta-Llama-3_3-70B-Instruct`, with no Authorization header or user key. OVH documents anonymous access at 2 requests/minute per IP and model.
4. Direct public `mishima` through Murakumo (no key), with a short bounded timeout because live tests showed it can be slow.
5. Public keyless `qwen3-vl-2b-instruct` as the final short-script fallback. Its free fleet capacity is degraded and can be inconsistent, so it has a bounded 40-second timeout.

When Cloudflare returns its daily neuron-quota error, the Worker skips its remaining Cloudflare models rather than retrying the exhausted allowance. OVH and Qwen are currently short-script fallbacks; long scripts do not use them. Every provider output must pass the premise-specific continuity gate; otherwise the Worker tries the next provider rather than accepting a poor script.

### Persian translation and correction

For bilingual output, the Worker tries Murakumo's public `murakumo/free` route, then direct `mishima`, before other configured routes. These routes are keyless, but live tests showed that the free router can return HTTP 422 for some prompt shapes and direct Mishima can be slow; they are not the primary screenplay path.

No new key, account, or manual dashboard change is required for OVH anonymous mode or the Qwen fallback. The OVH endpoint is `https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions`; the Murakumo endpoint is `https://api.murakumo.cloud/v1/chat/completions`.

## 7. Gemini free-tier testing (internal tests only)

The Worker also supports Gemini as an optional test provider. The text-generation fallback order is Cloudflare Workers AI → Groq → Gemini → OpenRouter. Gemini is attempted only when the `GEMINI_API_KEY` Secret is present. The default model is `gemini-3.5-flash-lite`; it can be overridden with the optional `GEMINI_MODEL` Worker variable.

For a limited internal test, create a key at https://aistudio.google.com/ and add it to the existing Cloudflare Worker as a **Secret** named exactly `GEMINI_API_KEY`. Never paste the key into ChatGPT, GitHub, or the public website. The Worker health endpoint reports only whether the Secret exists; it does not reveal the key or consume model quota.

Important restrictions: this Gemini route is for private/internal evaluation only, not for serving users of the public LUNA app on an unpaid API tier. Google's current additional terms require Paid Services when making API Clients available to users in the EEA, Switzerland, or the UK. Do not enable billing just for this test. Free-tier availability and model access can change. Also avoid sending personal, confidential, or sensitive information in test prompts.

Official references:
- Gemini API models: https://ai.google.dev/gemini-api/docs/models
- Gemini API pricing and free tier: https://ai.google.dev/gemini-api/docs/pricing
- Gemini API terms (effective March 23, 2026): https://ai.google.dev/gemini-api/terms

## 8. Mistral API Free mode (recommended fallback)

Mistral's official Studio quickstart says API access is enabled in Free mode with no credit card required; usage and rate limits apply. This is an included limited allowance, not unlimited free production capacity. Do not enable pay-as-you-go or add payment details for this setup.

1. Create an account and API key at https://console.mistral.ai/api-keys/ (or open Mistral Studio and choose API Keys).
2. Keep the key private. In the existing Cloudflare Worker `orange-firefly-6434`, add a **Secret** named exactly `MISTRAL_API_KEY` and paste the key there.
3. Save/deploy the Worker. The existing GitHub Actions Worker deployment will also deploy source changes; adding a secret is a separate Cloudflare dashboard action.
4. Open the Worker health URL. Its `providers.mistral` field should become `true`. This confirms only that the secret exists, not that generation has succeeded.
5. Run one real episode draft test in LUNA. A successful response must include a non-empty generated script and identify `provider: "mistral"` with the actual model. If the Free allowance is exhausted, the Worker must report the upstream error and must not return template text as AI success.

Default model: `mistral-small-latest`. You may optionally set a Worker variable `MISTRAL_MODEL` to another model available to your Free-mode organization. The Worker calls the official OpenAI-compatible chat-completions endpoint at `https://api.mistral.ai/v1/chat/completions`.

Official references:
- Mistral API key quickstart and Free-mode/no-card statement: https://docs.mistral.ai/getting-started/quickstarts/studio/activate-and-generate-api-key
- Mistral usage limits and Free-mode included monthly usage: https://docs.mistral.ai/admin/billing-usage/usage-limits
- Mistral API pricing: https://mistral.ai/pricing/api/


## 9. OpenRouter — easiest alternative when Mistral is blocked

OpenRouter's official developer page says you can create an API key and start without a subscription or payment card. Its free plan currently lists 25+ free models and a limit of 50 requests/day; free model calls are also limited to 20 requests/minute. This is limited free access, not unlimited production capacity.

1. Create an account at https://openrouter.ai/
2. After signing in, open https://openrouter.ai/settings/keys
3. Create an API key. Copy it once and keep it private.
4. In Cloudflare, open the existing Worker `orange-firefly-6434` → Settings → Variables and Secrets.
5. Add a Secret named exactly `OPENROUTER_API_KEY` and paste the key as its value. Do not add credits, choose a paid model, or enable auto top-up.
6. Save the Secret. The Worker deployment already supports OpenRouter and uses the free router model `openrouter/free` by default when no `OPENROUTER_MODEL` override is set.
7. Check the Worker health response: `providers.openrouter` should be `true`. Then run one real LUNA episode generation. Health only confirms the Secret is present; only a successful non-empty script confirms real model generation.

The current Worker source already contains the OpenRouter API integration. No source-code editing or manual code pasting is needed to add this provider; only the private Cloudflare Secret is required.

Official references:
- OpenRouter free signup and no-card API start: https://openrouter.ai/developers
- Free plan and rate limits: https://openrouter.ai/pricing
- Current free model catalogue: https://openrouter.ai/collections/free-models



## 8. NVIDIA NIM optional text fallback (added Nov 2, 2026)

The Worker supports NVIDIA's OpenAI-compatible NIM chat-completions API as an optional text-generation fallback. The default model is `nvidia/nemotron-3.5-bolt-e4b`; it can be overridden with `NVIDIA_MODEL`. The API endpoint is `https://integrate.api.nvidia.com/v1/chat/completions`. NVIDIA lists free API endpoints for developer prototyping; access, rate limits, and model availability are subject to NVIDIA account eligibility and current catalog status. Do not treat this as an unlimited production guarantee.

If NVIDIA access is available, add the API key to the existing Cloudflare Worker as a Secret named exactly `NVIDIA_API_KEY`. Optional model override: `NVIDIA_MODEL`. Never put the key in GitHub source, GitHub Pages, or this chat.

Mistral is another existing fallback option. Its official setup documentation says Free mode is enabled without a credit card, with usage and rate limits. Secret name: `MISTRAL_API_KEY`.


## 10. Keyless Murakumo fallbacks and remaining limits

### Text generation

The Worker uses `murakumo/free` first, then direct `mishima`, then Cloudflare Workers AI. It bypasses OpenRouter and needs no account, key, card, or Cloudflare Secret. The public Chat Completions route currently caps output at 2,048 tokens. The Worker sets `reasoning_effort: "medium"` and caps each request accordingly.

### Image quality analysis

The Worker tries `qwen3-vl-2b-instruct` through the public Murakumo Chat Completions endpoint first for image analysis; Cloudflare Llama4 Scout is the fallback if Qwen is busy or unavailable. The same model remains the final short-script fallback after OVH anonymous inference, but not for long scripts. It has degraded capacity, so text attempts are capped at 45 seconds. It accepts the generated image as an OpenAI-compatible `image_url` data URL and returns a text assessment. This is a small vision model and the live catalogue has marked its capacity as degraded, so it is a fallback rather than a quality guarantee.

### Privacy and free limits

Murakumo currently publishes a free allowance of 100 text requests per model per network per UTC day and five image-generation requests per network per UTC day. Shared service capacity still applies; busy refusals do not count. The service states that prompts are not used for training, but outputs can be stored for publication review, images may remain in the fleet cache, and approved examples can be public. Send only fictional LUNA material; never send personal, private, or confidential information.

### Preserve Cloudflare's free neuron allowance for visuals and voice

Text scripts and image analysis now use keyless Murakumo routes first. This preserves Cloudflare's daily neuron allowance for the more important visual and audio steps; Cloudflare remains the fallback if Murakumo is unavailable.

Cloudflare currently grants 10,000 free Neurons per day, resetting at 00:00 UTC. Published model rates:
- FLUX.1 schnell: 4.8 Neurons per 512×512 tile plus 9.6 Neurons per inference step. LUNA uses four steps.
- FLUX.2 Klein 4B: 5.37 Neurons per 512×512 input tile and 26.05 per output tile.
- MeloTTS: 18.63 Neurons per generated audio minute.

These are published unit rates, not a guaranteed image count; actual consumption depends on image dimensions and other model usage. The practical strategy is to avoid spending the daily Cloudflare pool on routine scripts and image scoring.

### What is not yet covered by a keyless fallback

- Still-image generation remains on Cloudflare FLUX.1 schnell.
- Reference-image editing remains on Cloudflare FLUX.2 Klein.
- Voice generation remains on Cloudflare MeloTTS. Murakumo's speech endpoint is documented but currently reports `speech-configured: false` / HTTP 501, so it is not a verified free TTS alternative.
- Video generation uses the separate Wan 2.2 route and is not repaired by the text/vision fallback.

Murakumo lists a public Hokusai image-generation endpoint, but its model card reports an unclear `other` license and no declared upstream license. It is therefore **not wired into the monetized LUNA production path** until commercial-use rights are clarified.

References:
- API and free limits: https://murakumo.cloud/docs and https://murakumo.cloud/
- Qwen3-VL model card: https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct
- Hokusai model card and license note: https://huggingface.co/awai-network/hokusai


### Fast keyless short-script fallback: Qwen3-VL

For short episodes, the Worker now tries the public `qwen3-vl-2b-instruct` text-capable route before Mishima, after Cloudflare and any configured provider keys. It requires no API key or Cloudflare Secret. The route is capped at 512 output tokens and is intended for Shorts/Reels drafts; longer 3–5 minute episodes continue to use the larger Mishima fallback. The model is smaller, so its story quality and continuity must be checked against the exact premise before publishing.

A direct no-key text-drafting probe returned HTTP 200 and a non-empty completion. This confirms the provider can generate text, not yet that the complete LUNA Worker screenplay pipeline passes. The Worker must still pass its end-to-end script test before this is treated as production-ready.


## Private canonical identity vault (R2)

The canonical LUNA/LEO reference images must not live only in browser IndexedDB or in a public GitHub repository. The Producer's private identity vault uses Cloudflare R2 as the project-level source of truth.

Before deploying the identity-vault branch, create two **private** R2 buckets in the same Cloudflare account as the Worker:

```bash
npx wrangler r2 bucket create luna-identity-assets
npx wrangler r2 bucket create luna-identity-assets-preview
```

The repository's `wrangler.toml` declares the `IDENTITY_BUCKET` binding to those bucket names. Do not enable public bucket access or publish object URLs. The Worker serves candidate previews only after the existing authenticated POST/token check.

After creating the buckets, deploy the Worker from the identity-vault branch and verify:
- `mode: "identity_status"` returns `sourceOfTruth: "private-r2"`;
- `mode: "identity_upload"` stores a candidate and returns its SHA-256 without approving it;
- `mode: "identity_asset_get"` returns an authenticated preview;
- `mode: "identity_approve"` only approves after explicit confirmation and an expected-version check.

A candidate upload is **not** canonical approval. LUNA and LEO remain unapproved until the owner reviews the exact preview and explicitly presses its approval button. Re-approval creates a new pack version and preserves the previous canonical record only in the version history policy; before production, extend this registry to keep immutable historical canonical records rather than overwriting the pointer.



### Optional Hugging Face ZeroGPU quota token

The Wan 2.2 video adapter can forward a Hugging Face token to the Space upload, job submission, polling, and video-download requests. This lets Hugging Face apply the account's eligible ZeroGPU quota instead of relying only on the unauthenticated public allowance.

1. Create or use a Hugging Face account and create a token with the minimum permissions required to access the public Space.
2. In Cloudflare Workers & Pages → orange-firefly-6434 → Settings → Variables and Secrets, add a **Secret** named exactly `HF_TOKEN`.
3. Never paste the token into this repository, GitHub Pages, browser code, or chat. Do not configure paid billing for this test.
4. The Worker treats this token as optional; without it, requests use the public unauthenticated quota and may be throttled.
5. A configured token only enables quota attribution. It does not prove that the Space is available, that the account has remaining free GPU time, or that a video job will succeed. Verify with a controlled test after the identity R2 buckets and approved canonical portrait are configured.

The current identity-vault implementation is a storage and approval foundation. It does not yet make image/video generation cross-provider identity-safe: provider adapters must still transmit the approved reference bytes, persist derived-image lineage, and reject providers that cannot accept references. Do not enable production video until those gates and tests are complete.
