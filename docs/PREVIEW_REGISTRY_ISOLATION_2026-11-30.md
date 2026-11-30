# LUNA Preview-only Character Registry Setup

Date: 2026-11-30  
Status: design and static safeguards only. No Cloudflare resource, binding, secret, Preview deployment, or Production setting was changed.

## Correct Cloudflare deployment model

The repository already has a valid Wrangler Workers Previews block. Cloudflare Workers Builds has also created branch Preview deployments automatically for this PR; the latest deployment URL reported by the PR bot at the time of inspection pointed to commit `3955efa`, not the current HEAD `6f700234`. The current HEAD's Preview deployment status/URL has not yet been independently confirmed. This automatic PR Preview is not a Production deployment:

```toml
[previews]
# Preview builds intentionally omit the production AI binding; keyless fallbacks remain available.
```

This is Cloudflare Workers **Previews** configuration, not a named Wrangler `[env.preview]` environment. Each branch gets its own Preview code/configuration/URL under the same Worker service; Preview settings are explicitly declared in `[previews]` and do not inherit Production settings. The current block is empty, so the registry KV binding is not available in Preview. Preview secrets are managed separately in Cloudflare and are not stored in this repository.

Important isolation rule: two Previews that use the same KV namespace ID share its data. A Preview registry must therefore use a dedicated non-production KV namespace ID. Never copy a Production KV namespace ID into `previews.kv_namespaces`.

## Current state verified in this branch

- Top-level Worker name remains `orange-firefly-6434`.
- The top-level `[ai]` binding is Production configuration.
- `[previews]` exists and intentionally contains no registry binding.
- No `LUNA_CHARACTER_REFERENCE_REGISTRY` binding exists at either scope.
- The Worker-side registry lookup is implemented, but it fails closed when the binding is absent.
- Even a valid registry approval is insufficient: the separate generation-budget authorization gate still returns HTTP 423.
- Cloudflare Workers Builds automatically created PR Preview deployments for earlier commits; no manual Preview deployment command was run in this task.
- No Cloudflare resource, KV binding, Preview secret, Production setting, or Worker deployment was manually mutated in this task.
- The latest PR-bot Preview URL observed pointed to commit `3955efa`; do not assume it includes the current HEAD until a new deployment record confirms that.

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
5. Populate Preview KV only with a deliberately non-approved test registry initially: no APPROVED candidate, no approval evidence, and no verified lineage. Never manufacture an approval to test the route.
6. Verify that the Preview Worker reports the registry as configured while every visual operation remains blocked before provider access. Do not send image/video requests, run retries, or invoke provider failover.
7. Keep the separate request-budget authorization gate closed. Any later spend test requires a separate explicit authorization with a named provider and one-request cap.

## Required review before enabling the binding

- Confirm the namespace ID belongs to the intended Preview-only KV namespace.
- Confirm no Production namespace ID is present in the Preview block.
- Confirm the Preview token is distinct from Production and stored as a Cloudflare secret.
- Confirm the Preview URL corresponds to the exact reviewed commit (not a stale deployment alias) and the Worker deployment target.
- Confirm the CI isolation test passes.
- Confirm no deployment command is run as part of this documentation/test change.

## Rollback

Remove only the Preview binding from the `[previews]` block and remove the Preview secret through Cloudflare's Preview secret controls. Do not alter Production bindings or secrets during Preview rollback.

## Authoritative Cloudflare references

- [Workers Previews configuration](https://developers.cloudflare.com/workers/previews/configuration/)
- [Preview resources and isolation](https://developers.cloudflare.com/workers/previews/resources/)

Cloudflare documents that Previews use the `previews` configuration block and that KV Previews sharing a namespace ID share data. A different namespace ID is required for isolation.
