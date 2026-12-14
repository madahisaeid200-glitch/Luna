# LUNA QA / R2 integration staging

Status: **STAGED MODULES ONLY — NOT A DEPLOYABLE INTEGRATION**

Branch: `integration/luna-qa-cost-firewall-r2`
Base: `main` at `cba4a208c3298739d6950c72edf93948713c99d7`

## What has been ported

This branch now contains the non-overlapping diagnostic modules, tests, and supporting documentation from PR #45 and PR #46, plus the cost-firewall regression test from PR #50.

The ported modules cover:
- bounded JSON request parsing;
- private asset manifests and R2 store helpers;
- owner-reviewed immutable character-anchor records;
- server-side episode QA gate and reports;
- scene ownership and scene-QA v1 contracts;
- temporal/video-frame QA contracts;
- advisory vision envelopes and adapter;
- orphan-asset audit and defect prioritization.

The related unit tests and operational documentation were copied from their source PR branches.

## Explicitly not integrated yet

The following high-conflict files have deliberately NOT been copied:
- `worker.js`
- `producer.html`
- `.github/workflows/luna-pr-quality-gates.yml`

They need one carefully authored integration rather than last-writer-wins copying.

## Required Worker invariants

1. Keep POST authentication mandatory and secrets server-side.
2. Extend CORS for `X-LUNA-Owner-Token` only for the owner-admin path; do not conflate owner token and Producer access token.
3. Apply bounded JSON parsing before mode dispatch.
4. Preserve the default-closed cost firewall for `image`, `image_edit`, and `video`, before any provider request.
5. Return a hard `SERVER_SCENE_QA_NOT_AVAILABLE` rejection for every `video` request until trusted server QA and owner review are actually implemented. No video provider handler may be reachable.
6. Add the private R2 asset upload/read and owner-anchor endpoints from PR #45 with strict owner authorization and integrity checks.
7. Keep the episode QA endpoint fail-closed; ignore all client-supplied QA/identity claims.
8. Preserve explicit consent before any third-party image transfer for advisory vision analysis.

## Workflow integration

The final workflow must retain the asset/anchor/episode-QA unit tests and the scene-QA v1 / generation-firewall assertions. Remove contradictory expectations: the test contract must assert one hard-reject video route and zero video-provider submissions, not a gated-but-present provider handler.

The PR #50 CORS assertion must be updated to match the final owner-token CORS policy. Do not weaken security merely to satisfy an older string assertion.

## Validation status

- Source modules and tests have been staged on this branch.
- No Worker or Producer runtime code has been integrated yet.
- No quality-gate run has been triggered for this staging branch.
- No Preview deployment, R2 bucket, secret, Production Worker, or generation setting has been changed.
- No image/video provider request has been made.

This branch must not be deployed or merged until the Worker and workflow integration is complete and the full quality-gate suite passes.
