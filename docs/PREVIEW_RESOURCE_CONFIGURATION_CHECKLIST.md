# LUNA Preview resource configuration checklist

Status: **HANDOFF REQUIRED — branch code and CI checks pass, but no Cloudflare dashboard settings were changed. A read-only Cloudflare API audit on 2026-12-02 returned HTTP 404 for `luna-preview-budget-isolated`, confirming the separate admin Worker is not deployed.**
Scope: isolated Preview environments only. Do not copy Production credentials, bindings, buckets, or Durable Object namespaces.

This checklist separates two different deployments that must not be confused:

1. **Main Worker branch Preview** — the Cloudflare Workers Builds Preview for `orange-firefly-6434`, using the repository-root `wrangler.toml` and `worker.js`. This is the target for the current exact-PR-head health/auth smoke.
2. **Isolated budget-admin Preview Worker** — the separate Worker defined by `wrangler.preview.toml` and `worker.preview.js`, named `luna-preview-budget-isolated`. It contains the Preview-only Durable Object admin surface. It is not selected by the default root Preview command.

A successful test of deployment 1 does not prove deployment 2, its Durable Object, Access policy, or R2 storage is configured.

## 1. Main Worker branch Preview (exact PR smoke)

The root `wrangler.toml` has `main = "worker.js"` and an empty `[previews]` block. That empty block is valid for a Preview that needs no separate runtime bindings. The default Workers Builds Preview command, `npx wrangler preview`, reads this root config; it does **not** automatically select `wrangler.preview.toml`.

In Cloudflare Workers Builds for `orange-firefly-6434`, confirm:

- Pull-request Preview builds are enabled.
- A Preview host is enabled (`workers.dev` or a custom Preview domain).
- The Preview command is `npx wrangler preview` and its output reports the Preview and immutable Deployment URLs to Workers Builds.
- The build uses Wrangler **4.135.0 or later**. Cloudflare states Workers Builds uses the Wrangler version in the project's `package.json`; this repository currently has no root `package.json` or lockfile, so the version is not pinned in the repository. Add and review an explicit project-local Wrangler dependency before relying on this path; do not assume a global CLI version is used.
- The Preview deployment record identifies the exact PR head SHA. The current health/auth workflow deliberately rejects an older Worker deployment if `worker.js`, Wrangler config, package metadata, or other runtime inputs changed.

Cloudflare's current troubleshooting guidance says a successful build can still show “No Preview URL” when no Preview host is enabled or the Preview command does not report its URL. See [Cloudflare troubleshooting](https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/), [Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), and [Preview setup](https://developers.cloudflare.com/workers/previews/get-started/).

The main Worker Preview only validates the health/auth boundary of `worker.js`. It does not provision or validate the separate budget-admin Durable Object or private R2 bucket.

## 2. Isolated budget-admin Preview Worker (separate deployment)

The isolated admin Worker uses:

- Config: `wrangler.preview.toml`
- Entry point: `worker.preview.js`
- Worker name: `luna-preview-budget-isolated`
- Durable Object: `GENERATION_BUDGETS` / `GenerationBudgetDO`
- Migration: SQLite migration `v1`

A read-only Cloudflare script-settings audit on 2026-12-02 returned HTTP 404 for `luna-preview-budget-isolated`; it is not currently deployed. The main Worker's successful exact-PR Preview health/auth check does not deploy or validate this separate admin Worker. The Production settings endpoint returned an empty binding-name list, so that API response is not evidence that Production secrets are absent; the separate invalid-token POST smoke is the current evidence that Production rejects unauthorized requests.

These files are separate from the root Workers Builds config. They are not deployed by `npx wrangler preview` unless the command explicitly selects this config, for example:

```sh
npx wrangler preview --config wrangler.preview.toml
```

Do not replace the main Worker's Preview command with that command unless Cloudflare's build integration is intentionally being changed to deploy and report the isolated admin Worker instead. The main Worker health/auth smoke must not mistake its URL for the isolated admin Worker. Prefer a separate, explicitly scoped Preview build/deployment path for this second Worker, with its own URL, credentials, Access protection, and verification. Never use `wrangler deploy` or a Production config for this task.

Before enabling this isolated admin surface, configure only Preview resources:

| Name | Type | Purpose |
| --- | --- | --- |
| `LUNA_ACCESS_TOKEN` | Secret | Worker POST authentication; use a newly generated Preview-only value |
| `PREVIEW_ADMIN_ALLOWED_EMAILS` | Variable | Comma-separated exact email allowlist for the Preview budget admin |
| `PREVIEW_ACCESS_AUD` | Variable | Exact audience tag of the Cloudflare Access application; must equal `ctx.access.aud` |
| Cloudflare Worker-level Access | Dashboard policy | Protect **all traffic** to the dedicated `luna-preview-budget-isolated` Worker, including its `workers.dev` URL and Preview deployments; provide the platform-authenticated `ctx.access` identity |

Never copy the Production `LUNA_ACCESS_TOKEN`. Never place token values in Git, PR comments, workflow logs, or issue text. Before any endpoint test, enable Worker-level Access on the dedicated isolated Worker with scope **All traffic** and an allow policy limited to the owner's verified email. Do not rely on a hostname-only rule that leaves another Worker URL reachable. Verify that unauthenticated requests do not reach the handler and that the authenticated invocation receives `ctx.access`. Do not enable admin routes until Access and the exact email allowlist are verified. See [Cloudflare Access for Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).



The Preview admin handler now checks both the verified identity email and the exact Access audience tag. A missing `PREVIEW_ACCESS_AUD` returns HTTP 503; a mismatch returns HTTP 403 before any Durable Object RPC. The Access application's audience tag is available in the Cloudflare Access application details and must be copied exactly; never guess it.

Do not populate the trusted registry with the current experimental LUNA/LEO candidates. No final naturalistic character reference is approved yet. Do not create a provider allowlist or provision a real budget until the exact reference, provider/model, one-shot cost ceiling, and explicit owner authorization are established.

The admin handler also requires reviewed Preview-only configuration:

| Name | Type | Purpose |
| --- | --- | --- |
| `LUNA_CHARACTER_REFERENCE_REGISTRY` | Variable or secret | JSON registry snapshot used by the budget proposal validator |
| `LUNA_BUDGET_POLICY` | Variable or secret | JSON policy containing `maxCostUsd`, `maxLifetimeMs`, and `allowedProviders` |

Use only a reviewed Preview test registry and a zero/low-risk allowlisted test provider/model. These values do not authorize generation by themselves. The admin endpoint can only provision a one-shot budget after explicit Access identity validation, exact allowlist validation, registry/approval/lineage validation, policy validation, and atomic uniqueness checks.

The dedicated Worker config declares its own `GENERATION_BUDGETS` binding and SQLite migration. Confirm in the isolated Worker's deployment details that this class/namespace was created for this Worker and that migration `v1` was applied. Do not assume the main Worker Preview's namespace or deployment is the same resource. Never bind a Production namespace.

CI now runs `npx --yes wrangler@4.135.0 deploy --dry-run --config wrangler.preview.toml`. The dry-run successfully bundled this entrypoint (176.38 KiB, 42.16 KiB gzip) and exited without upload. This validates packaging/config parsing only; it does not create the Worker, namespace, migration, Access application, or live RPC path.

## 3. Private reference storage (separate gate)

Do not add an R2 binding until an empty, dedicated Preview bucket has been created and its exact bucket name is confirmed.

Only then add a Preview-only R2 binding named `LUNA_REFERENCE_ASSETS` to the isolated Preview configuration. Do not guess a bucket name, bind the Production bucket, or expose the bucket publicly. Upload only disposable test assets until the real registry and approvals are reviewed.

The current Worker contract is PNG-only and checks the exact object key, object size, custom SHA-256 metadata, PNG signature, and recomputed SHA-256. Offline mocks are not evidence of a live R2 read.

## 4. Validation sequence after dashboard configuration

1. Confirm the main Worker Cloudflare bot comment reports a Preview URL and immutable deployment record for the exact PR head SHA.
2. Run the exact-head main Worker GET health and invalid-token POST smoke. Expected POST: 401 when the Preview secret is configured; 503 only while it is absent.
3. Separately deploy the isolated budget-admin Worker using `wrangler.preview.toml`; record and verify its own Preview URL and deployed commit.
4. Confirm real Cloudflare Access identity and allowlist denial/acceptance against the isolated admin hostname. Do not expose identity tokens or email lists in logs.
5. Confirm admin provision/revoke calls reach only the isolated Preview Durable Object and return `generationStarted: false`.
6. After a dedicated R2 bucket is provisioned, verify a disposable PNG object against the real isolated Preview R2 binding.
7. Confirm image, image-edit, and video routes remain locked with HTTP 423 and no provider invocation.
8. Re-run the Production read-only health/auth check and confirm no Production settings/resources changed.

## 5. Hard stop conditions

Stop and leave visual generation locked if any of these is true:

- No exact-head main Worker Preview URL/deployment record is emitted.
- Wrangler version is below 4.135.0 or not pinned/reproducibly established for Workers Builds.
- The isolated admin Worker Preview has not been separately deployed and identified.
- The Preview secret or Access identity is missing.
- The admin allowlist, registry, or policy is absent or malformed.
- The isolated Preview Durable Object migration/binding is not confirmed.
- The dedicated Preview R2 bucket is not verified.
- A real reference object fails any integrity check.
- A test would invoke a paid provider, consume a quota, or touch Production.

No step in this checklist approves LUNA/LEO character references or authorizes a real image/video generation request.
