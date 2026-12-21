# LUNA Studio

A lightweight browser-first production workspace for the LUNA & LEO virtual couple.

> **Project control document:** read [PROJECT_LEDGER.md](PROJECT_LEDGER.md) before every work session. It records approved/rejected references, decisions, constraints, pipeline status, and the exact next checkpoint. Do not treat drafts or archive images as approved character references.

## Current architecture

- `index.html`: episode dashboard and saved episode list (browser-local storage).
- `producer.html`: script drafting, character profiles, production-pack creation, image workflow and a short browser preview.
- `worker.js`: Cloudflare Worker AI backend (script, production-pack, image and optional vision modes).
- `_worker.js`: Cloudflare Pages same-origin `/api` proxy to the existing AI Worker.

The GitHub Pages site is the primary working deployment. Cloudflare Pages deployment is optional and currently requires a Cloudflare API token with the correct account permissions.

## Portable production-pack export

After generating a script and then a production pack in the Producer, use **Export standard JSON for video engine** to download `LUNA-production-pack.json`.

Schema version: `luna-production-pack@1.1.0`

Top-level fields:

- `episode`: title, premise, duration, tone and language.
- `characters`: the saved Luna/Leo character bible.
- `episodeScript`: the finished episode script.
- `productionPackMarkdown`: the complete, unmodified AI production pack, retained as the source of truth.
- `productionSections`: best-effort section extraction keyed as `episodeSummary`, `characterContinuity`, `shotList`, `imagePrompts`, `motionPrompts`, `voiceAndSound`, `captions`, `editingPlan` and `qualityCheck`.
- `shotListRaw`: the complete raw shot-list section, retained even if scene parsing cannot recognize its format.
- `shots`: conservatively parsed scene records. Each recognized record includes `id` and `raw`; clear labels such as duration, camera/framing, action, emotion and dialogue are added only when explicitly present.
- `firstImagePrompt`: convenience field for the first scene image prompt.
- `targetFormats`: intended aspect-ratio targets (9:16 and 16:9).

This is an interchange/export format; it does not itself render a finished video or invoke an AI model. Keeping the export self-contained allows a future renderer (for example a separately hosted Remotion service) to be added without replacing the existing browser app or AI Worker.

## Video rendering roadmap

1. Keep the current browser preview as a lightweight fallback.
2. Refine the current best-effort scene parser against real production-pack examples, then validate scene records.
3. Add a separately hosted render service for MP4 output; do not attempt to run a full Node/FFmpeg renderer inside GitHub Pages.
4. Add voice generation, captions and music only as independent optional stages, so one failed stage does not block the rest.

## Privacy and storage

Episode drafts, character profiles and generated images are currently stored in the browser used to create them. Export important work before clearing browser data or changing devices.

## Remotion renderer prototype

A first renderer scaffold now lives in `renderer/`. It reads the exported `luna-production-pack@1.1.0` JSON and renders a vertical 1080×1920 H.264 MP4 with animated scene cards, episode title, scene actions/emotions and dialogue overlays.

This is intentionally a **motion-graphics proof of concept**, not yet a finished AI video generator: it does not generate character images, lip-sync, voice, music or photorealistic footage. Those will be separate stages. The sample input is `samples/luna-demo-pack.json`.

To render locally in a Node.js environment:
```bash
cd renderer
npm install
npm run render:sample
```
The output is written to `renderer/renders/luna-demo.mp4`. GitHub Pages and an Android browser cannot run this Node/Chromium/FFmpeg render process by themselves; it needs a Node-capable runner or hosted render service.

## On-device MP4 rendering (new prototype)

The `browser-renderer/` app is a second Remotion path designed for phones and static hosting. It uses `@remotion/web-renderer` and the browser WebCodecs API to render an MP4 locally, without a Node server. After the Pages workflow builds it, open:

`https://madahisaeid200-glitch.github.io/Luna/render/`

Import the JSON downloaded from Producer, then render. The page checks whether the current browser can encode H.264 MP4 before starting. Chrome 94+ is the documented minimum for client-side rendering, but actual codec support varies by device/browser. Mobile rendering is limited by memory, battery and thermal performance; start with short episodes. Keep the server-side renderer in `renderer/` as a fallback for longer or heavier renders.

The browser renderer currently outputs animated text-based scene cards, not AI-generated character footage. Client-side rendering uses WebCodecs/Mediabunny and supports a subset of CSS; richer footage, images, speech, lip-sync and music remain separate production stages. See the [Remotion client-side rendering guide](https://www.remotiondocs.com/docs/client-side-rendering) and [limitations](https://www.remotiondocs.com/docs/client-side-rendering/limitations).


## Project control and quality records

Before changing the application, read the [Project Ledger](PROJECT_LEDGER.md). Supporting records:

- [Project System Playbook — pilot draft](docs/PROJECT_SYSTEM_PLAYBOOK.md)

- [Permanent 23-seat Team Registry](docs/TEAM_ROSTER.md)
- [Project Memory & Continuity Protocol](docs/PROJECT_MEMORY_PROTOCOL.md)
- [Session Log](docs/SESSION_LOG/2026-12-21.md)
- [Decision Register](docs/DECISIONS.md)
- [Asset Registry](docs/ASSET_REGISTRY.md)
- [Issue & Learning Register](docs/ISSUES_AND_LEARNINGS.md)
- [Session Template](docs/SESSION_TEMPLATE.md)
- [Browser Backup & Restore Specification — design only](docs/BACKUP_RESTORE_SPEC.md)

These records are the project's durable working memory. The playbook remains a pilot until validated through repeated project cycles.
