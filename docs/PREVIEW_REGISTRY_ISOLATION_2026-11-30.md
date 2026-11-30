# LUNA Preview-only Character Registry Setup

Date: 2026-11-30  
Status: design and static safeguards only. No Cloudflare resource, binding, secret, or Production setting was changed.

## Correct Cloudflare deployment model

The repository uses the Cloudflare Workers **Previews** configuration block, not a named Wrangler `[env.preview]` environment:

```toml
[previews]
# Preview builds intentionally omit the production AI binding; keyless fallbacks remain available.
```

Each branch gets its own Preview code/configuration/URL under the same Worker service. Preview settings are explicitly declared in `[previews]` and do not inherit Production settings. The current block is empty, so the character-registry KV binding is not available in Preview. Preview secrets are managed separately in Cloudflare and are not stored in this repository.

Important isolation rule: two Previews that use the same KV namespace ID share its data. A Preview registry must therefore use a dedicated non-production KV namespace ID. Never copy a Production KV namespace ID into `previews.kv_namespaces`.

## Exact-HEAD verification — 2026-11-30

- PR: https://github.com/madahisaeid200-glitch/Luna/pull/42
- Exact deployed Preview HEAD verified: `9f43e57c1e7d10bdd89b78d0b61354106360c393`.
- Later documentation/test-only branch HEAD at the current checkpoint: `743f8868c3aa6e6807954156c7c9fd5fc3b95d3d`. This newer commit is not yet confirmed as deployed to Cloudflare Preview; its CI result is tracked separately.
- Cloudflare Workers Builds PR comment confirms successful build and deployment for that exact commit at 2026-11-30 07:36:34 UTC.
- Stable branch Preview URL: https://docs-luna-leo-candidate-review-2026-11-30-orange-firefly-6434.madahisaeid200.workers.dev
- Immutable deployment URL reported for the same commit: https://bb9212d3-orange-firefly-6434.madahisaeid200.workers.dev
- The exact-HEAD quality-gates workflow run #671 (`46374852801`) passed all four jobs:
  - Preview Worker health and dummy-token rejection (no AI quota).
  - Production Worker read-only health and dummy-token rejection.
  - Cloudflare secret-binding audit (binding names only; no secret values read).
  - Static/QA tests, including registry, preflight, Worker visual-generation barrier, Worker registry lookup, and Producer UI gate.
- The independent Preview registry isolation workflow run #5 (`46374852821`) passed.
- The PR remains OPEN, DRAFT, and unmerged.
- These results verify deployment and automated health/auth/safeguard checks only. They do not prove character-reference approval or authorize image/video generation.

## Current state verified in this branch

- Top-level Worker name remains `orange-firefly-6434`.
- The top-level `[ai]` binding is Production configuration.
- `[previews]` exists and intentionally contains no registry binding.
- No `LUNA_CHARACTER_REFERENCE_REGISTRY` binding exists at either scope.
- No KV namespace binding exists at either scope. The Preview isolation test now explicitly rejects any top-level KV namespace or Preview KV namespace until a dedicated Preview resource is provisioned and reviewed.
- The Preview isolation test also explicitly rejects an AI binding under `[previews]`, protecting against accidental re-enablement of the Production AI binding.
- The Worker-side registry lookup is implemented, but it fails closed when the binding is absent.
- Even a valid registry approval is insufficient: the separate generation-budget authorization gate still returns HTTP 423.
- The exact-HEAD Preview deployment is confirmed by the PR bot; no manual Preview deployment command was run.
- No Cloudflare resource, KV binding, Preview secret, Production setting, or Worker deployment was manually mutated.

## Future Preview-only setup — gated, not executed

Only after a dedicated Preview KV namespace has been deliberately created and its ID independently verified:

1. Create a new KV namespace specifically for LUNA branch Previews. Do not reuse any Production namespace.
2. Add the binding only under the existing `[previews]` block:

   ```toml
   [[previews.kv_namespaces]]
   binding = "LUNA_CHARACTER_REFERENCE_REGISTRY"
   id = "<DEDICATED_PREVIEW_KV_NAMESPACE_ID>"
   ```

   The placeholder above is documentation only. Do not commit it as a live Wrangler value.
3. Keep the top-level Production configuration free of this binding until a separate Production change is explicitly reviewed and authorized.
4. Configure a distinct Preview `LUNA_ACCESS_TOKEN` secret through Cloudflare's Preview secret controls. Do not copy or expose the Production token. Secrets are not stored in this file.
5. Populate Preview KV initially only with a deliberately non-approved test registry: no APPROVED candidate, no approval evidence, and no verified lineage. Never manufacture an approval to test the route.
6. Verify that the Preview Worker reports the registry as configured while every visual operation remains blocked before provider access. Do not send image/video requests, run retries, or invoke provider failover.
7. Keep the separate request-budget authorization gate closed. Any later spend test requires separate explicit authorization with a named provider and one-request cap.

## Required review before enabling the binding

- Confirm the namespace ID belongs to the intended Preview-only KV namespace.
- Confirm no Production namespace ID is present in the Preview block.
- Confirm the Preview token is distinct from Production and stored as a Cloudflare secret.
- Confirm the Preview URL corresponds to the exact reviewed commit and Worker deployment target.
- Confirm the CI isolation test passes.
- Confirm no deployment command is run as part of a documentation/test-only change.

## Rollback

Remove only the Preview binding from the `[previews]` block and remove the Preview secret through Cloudflare's Preview secret controls. Do not alter Production bindings or secrets during Preview rollback.

## Authoritative Cloudflare references

- [Workers Previews configuration](https://developers.cloudflare.com/workers/previews/configuration/)
- [Preview resources and isolation](https://developers.cloudflare.com/workers/previews/resources/)

Cloudflare documents that Previews use the `previews` configuration block and that KV Previews sharing a namespace ID share data. A different namespace ID is required for isolation.
