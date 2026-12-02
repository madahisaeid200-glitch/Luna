# LUNA Preview resource configuration checklist

Status: **HANDOFF REQUIRED — no Cloudflare dashboard settings were changed by this repository update.**
Scope: the isolated Preview environment only. Do not copy Production credentials, bindings, buckets, or Durable Object namespaces.

This checklist exists because the code and offline tests are ready, but the Cloudflare Preview integration is not yet demonstrably configured for this branch.

## 1. Cloudflare Workers Builds / Preview URL

In the Cloudflare dashboard, inspect the Git integration for the `orange-firefly-6434` Worker and confirm:

- Pull-request Preview deployments are enabled.
- A Preview hostname is enabled and a Preview URL is emitted in the PR bot comment.
- The configured Preview build command is compatible with the repository's actual entrypoint and Wrangler version. Cloudflare's current guidance identifies `npx wrangler preview` (Wrangler 4.135.0+) or `npx cf previews deploy` as Preview commands; verify against the dashboard's current UI and installed CLI before changing it.
- The Preview deployment record must identify the exact PR head commit. Do not reuse an older Preview when any Worker runtime input changed.

After saving dashboard settings, push a harmless documentation-only commit to this branch only if Cloudflare requires a new PR build to emit a fresh Preview URL. Do not push to `main`.

## 2. Preview-only authentication and admin identity

Preview settings do not inherit Production secrets. Configure the following only in the Preview environment:

| Name | Type | Purpose |
| --- | --- | --- |
| `LUNA_ACCESS_TOKEN` | Secret | Worker POST authentication; use a newly generated Preview-only value |
| `PREVIEW_ADMIN_ALLOWED_EMAILS` | Variable | Comma-separated exact email allowlist for the Preview budget admin |
| Cloudflare Access application | Dashboard policy | Protect the Preview hostname and provide the platform-authenticated `ctx.access` identity used by the admin handler |

Never copy the Production `LUNA_ACCESS_TOKEN`. Never place token values in Git, PR comments, workflow logs, or issue text. Do not enable the admin routes until the Access application and exact email allowlist have both been verified.

The admin handler also requires trusted Preview configuration for provisioning:

| Name | Type | Purpose |
| --- | --- | --- |
| `LUNA_CHARACTER_REFERENCE_REGISTRY` | Variable or secret | JSON registry snapshot used by the budget proposal validator |
| `LUNA_BUDGET_POLICY` | Variable or secret | JSON policy containing `maxCostUsd`, `maxLifetimeMs`, and `allowedProviders` |

Use only a reviewed Preview test registry and a zero/low-risk allowlisted test provider/model. These values do not authorize generation by themselves. The admin endpoint can only provision a one-shot budget after explicit Access identity validation, exact allowlist validation, registry/approval/lineage validation, policy validation, and atomic uniqueness checks.

The Durable Object binding `GENERATION_BUDGETS` and class `GenerationBudgetDO` are declared in `wrangler.preview.toml`; confirm that the Preview deployment has applied the SQLite migration. Never bind the Production namespace.

## 3. Private reference storage (separate gate)

Do not add an R2 binding until an empty, dedicated Preview bucket has been created and its exact bucket name is confirmed.

Only then add a Preview-only R2 binding named `LUNA_REFERENCE_ASSETS` to `wrangler.preview.toml`. Do not guess a bucket name, bind the Production bucket, or expose the bucket publicly. Upload only disposable test assets until a real registry and approvals are reviewed.

The current Worker contract is PNG-only and checks the exact object key, object size, custom SHA-256 metadata, PNG signature, and recomputed SHA-256. Offline mocks are not evidence of a live R2 read.

## 4. Validation sequence after dashboard configuration

1. Confirm the Cloudflare bot comment reports a deployed Preview URL for the exact PR head SHA.
2. Run the exact-head Preview GET health and invalid-token POST smoke. Expected POST: 401 when the Preview secret is configured; 503 only while it is absent.
3. Confirm Access identity and allowlist denial/acceptance using the real Preview Access application. Do not expose identity tokens or email lists in logs.
4. Confirm admin provision/revoke calls reach only the Preview Durable Object and return `generationStarted: false`.
5. After a dedicated R2 bucket is provisioned, verify a disposable PNG object against the real Preview R2 binding.
6. Confirm image, image-edit, and video routes remain locked with HTTP 423 and no provider invocation.
7. Re-run the Production read-only health/auth check and confirm no Production settings/resources changed.

## 5. Hard stop conditions

Stop and leave visual generation locked if any of these is true:

- No exact-head Preview URL is emitted.
- The Preview secret or Access identity is missing.
- The admin allowlist, registry, or policy is absent or malformed.
- The Preview Durable Object migration/binding is not confirmed.
- The dedicated Preview R2 bucket is not verified.
- A real reference object fails any integrity check.
- A test would invoke a paid provider, consume a quota, or touch Production.

No step in this checklist approves LUNA/LEO character references or authorizes a real image/video generation request.
