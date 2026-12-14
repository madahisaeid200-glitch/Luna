# LUNA QA / R2 integration staging

Status: **INTEGRATED ON STAGING BRANCH — NOT DEPLOYABLE; REAL R2 AND TRUSTED SCENE QA REMAIN BLOCKED**

Branch: `integration/luna-qa-cost-firewall-r2`
Base: `main` at `cba4a208c3298739d6950c72edf93948713c99d7`

## Integrated on this branch

The staging branch now contains the non-overlapping modules, tests, and operational docs from PR #45 and PR #46, plus the cost-firewall regression coverage from PR #50.

The conflicting runtime files have also been integrated deliberately:

- `worker.js`: PR #45 bounded JSON parsing, private R2 asset upload/read routes, immutable owner-anchor approval/retrieval, episode QA gate, advisory vision boundary, and existing authenticated routes.
- `producer.html`: matching private asset upload/readback and candidate-review panel. Browser code explicitly refuses owner approval operations; approval remains a local owner-admin CLI action.
- `.github/workflows/luna-pr-quality-gates.yml`: asset/anchor/episode-QA tests plus scene-QA v1 and generation-firewall contract tests; integration branch push is included in workflow triggers.

## Enforced Worker invariants

1. POST authentication remains mandatory. Producer access and owner credentials are separate; owner-only routes require `X-LUNA-Owner-Token` and reject identical credentials.
2. CORS explicitly permits `Authorization, Content-Type, X-LUNA-Owner-Token` for the exact published GitHub Pages origin.
3. Bounded JSON parsing occurs before mode dispatch.
4. A shared default-closed cost firewall blocks `image`, `image_edit`, and `video` before provider calls unless the server-side flag is explicitly enabled.
5. Even if the cost window is enabled, every `video` request returns `SERVER_SCENE_QA_NOT_AVAILABLE`; the Wan generation submission handler has been removed. Read-only `video_health` metadata diagnostics remain separate.
6. Private R2 asset routes fail closed with 503 when `LUNA_ASSETS` is not bound. Asset IDs, storage keys, timestamps, and digests are server-derived.
7. Owner-anchor approval/retrieval is immutable and separately authenticated. Approval records explicitly do not establish biometric identity or authorize generation.
8. Episode QA remains fail-closed in `REVIEW`; it derives readiness from Worker configuration and ignores client-supplied approval/identity claims.
9. Third-party image transfer for advisory vision analysis still requires explicit consent.

## Validation status

- First staging push run: GitHub Actions run #1552. The static/QA job passed 27 tests but failed to load the Worker in one test harness because that test used a data-URL module import with relative Worker imports. The separate Production auth and Cloudflare binding-name audit jobs passed.
- Test harness corrected to import the Worker module directly: commit `ec5a42281b31e0dd1f69dc9ccc9f773b82ad12de`.
- Follow-up GitHub Actions run #1553 was triggered for that correction; its final result must be checked before this branch is considered green.
- Offline R2 tests use an in-memory bucket. They do not prove real Cloudflare R2 connectivity.
- No Preview R2 bucket name has been supplied or confirmed; `wrangler.toml` still has an empty `[previews]` block and no R2 binding.
- No Preview owner secret has been provisioned; no R2 bucket, secret, Preview deployment, Production Worker, or generation setting has been changed.
- No image/video generation provider request has been made.

## Remaining blockers before any deployment

1. Obtain owner-confirmed name for a dedicated private Preview R2 bucket; add only the Preview binding after confirmation.
2. Provision a separate Preview `LUNA_ACCESS_TOKEN` and `LUNA_OWNER_TOKEN` through Cloudflare's trusted secret workflow; never paste values into chat or commit them.
3. Run the synthetic PNG upload/readback integrity test against Preview R2.
4. Separately review and approve the exact LUNA and LEO canonical reference images. The archive inventory still has no approved canonical anchors.
5. Implement trusted server-side scene QA and owner review storage. Until then, video remains hard-blocked and image generation remains closed by default.
6. Re-run the complete CI suite, then perform Preview-only smoke tests. Production changes require a separate explicit approval.

This branch is not merged to `main` and must not be deployed to Production.
