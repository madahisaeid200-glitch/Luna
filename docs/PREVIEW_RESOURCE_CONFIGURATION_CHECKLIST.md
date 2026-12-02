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

The isolated admin Worker Preview uses:

- Config: `wrangler.preview.toml`
- Entry point: `worker.preview.js`
- Worker name: `luna-preview-budget-isolated`
- Durable Object: `GENERATION_BUDGETS` / `GenerationBudgetDO`
- Migration: SQLite migration `v1`
- Preview binding: `[[previews.durable_objects.bindings]]` must explicitly repeat `GENERATION_BUDGETS` / `GenerationBudgetDO`, because the code reads `env.GENERATION_BUDGETS`. The top-level binding alone configures the dedicated Worker's non-Preview environment and is not enough for a Worker Preview.

A read-only Cloudflare script-settings audit on 2026-12-02 returned HTTP 404 for `luna-preview-budget-isolated`; it is not currently deployed. The main Worker's successful exact-PR Preview health/auth check does not deploy or validate this separate admin Worker. The Production settings endpoint returned an empty binding-name list, so that API response is not evidence that Production secrets are absent; the separate invalid-token POST smoke is the current evidence that Production rejects unauthorized requests.

These files are separate from the root Workers Builds config. The main Worker build does not select this config automatically. Create/update the isolated branch Preview with the Preview command and this explicit config:

```sh
npx wrangler preview --config wrangler.preview.toml --name <isolated-preview-name>
```

This creates a Preview for the separate Worker name in `wrangler.preview.toml`; it does not require changing the main Worker's Preview command. Keep the Preview name stable for the intended branch and record its Preview URL plus immutable deployment URL. Never use `wrangler deploy` or a Production config for this task. Cloudflare automatically provisions a separate Durable Object namespace and storage for each Preview; the `previews.durable_objects.bindings` entry is required because this code accesses the namespace through `env`. See [Preview configuration](https://developers.cloudflare.com/workers/previews/configuration/) and [Durable Object isolation](https://developers.cloudflare.com/workers/previews/resources/).

Before enabling this isolated admin surface, configure only Preview resources:

| Name | Type | Purpose |
| --- | --- | --- |
| `LUNA_ACCESS_TOKEN` | Secret | Worker POST authentication; use a newly generated Preview-only value |
| `PREVIEW_ADMIN_ALLOWED_EMAILS` | Variable | Comma-separated exact email allowlist for the Preview budget admin |
| `PREVIEW_ACCESS_AUD` | Variable | Exact audience tag of the Cloudflare Access application; must equal `ctx.access.aud` |
| Cloudflare Worker-level Access | Dashboard policy | Protect **all traffic** to the dedicated `luna-preview-budget-isolated` Worker, including its `workers.dev` URL and Preview deployments; provide the platform-authenticated `ctx.access` identity |


Keep the admin variables in the **Preview-only** configuration scope: use `[previews.vars]` in `wrangler.preview.toml` or the Worker's **Previews Base** settings, then copy the generated Preview configuration into the file. Do not place `PREVIEW_ADMIN_ALLOWED_EMAILS`, `PREVIEW_ACCESS_AUD`, `LUNA_CHARACTER_REFERENCE_REGISTRY`, or `LUNA_BUDGET_POLICY` in top-level `[vars]`, which belongs to the Worker's non-Preview environment. Keep registry/policy values server-side; do not expose them to the browser or publish them in logs.

Set the access token only as a secret for the isolated Preview, for example:
```sh
npx wrangler preview secret put LUNA_ACCESS_TOKEN --name <isolated-preview-name>
```
Enter a newly generated Preview-only value at the CLI prompt. Do not reuse the Production token or paste any token into this chat, source files, or CI logs. Cloudflare's Preview secret commands are documented [here](https://developers.cloudflare.com/workers/previews/configuration/#secrets).

Never copy the Production `LUNA_ACCESS_TOKEN`. Never place token values in Git, PR comments, workflow logs, or issue text. Before any endpoint test, enable Worker-level Access on the dedicated isolated Worker with scope **All traffic** and an allow policy limited to the owner's verified email. Do not rely on a hostname-only rule that leaves another Worker URL reachable. Verify that unauthenticated requests do not reach the handler and that the authenticated invocation receives `ctx.access`. Do not enable admin routes until Access and the exact email allowlist are verified. See [Cloudflare Access for Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).



The Preview admin handler now checks both the verified identity email and the exact Access audience tag. A missing `PREVIEW_ACCESS_AUD` returns HTTP 503; a mismatch returns HTTP 403 before any Durable Object RPC. The Access application's audience tag is available in the Cloudflare Access application details and must be copied exactly; never guess it.

Do not populate the trusted registry with the current experimental LUNA/LEO candidates. No final naturalistic character reference is approved yet. Do not create a provider allowlist or provision a real budget until the exact reference, provider/model, one-shot cost ceiling, and explicit owner authorization are established.

The admin handler also requires reviewed Preview-only configuration:

| Name | Type | Purpose |
| --- | --- | --- |
| `LUNA_CHARACTER_REFERENCE_REGISTRY` | Variable or secret | JSON registry snapshot used by the budget proposal validator |
| `LUNA_BUDGET_POLICY` | Variable or secret | JSON policy containing `maxCostUsd`, `maxLifetimeMs`, and `allowedProviders` |

Use only a reviewed Preview test registry and a zero/low-risk allowlisted test provider/model. These values do not authorize generation by themselves. The admin endpoint can only provision a one-shot budget after explicit Access identity validation, exact allowlist validation, registry/approval/lineage validation, policy validation, and atomic uniqueness checks.

The dedicated Worker config declares the top-level `GENERATION_BUDGETS` binding for its non-Preview environment, and the matching `previews.durable_objects.bindings` entry for each branch Preview. The migration `v1` remains top-level. Confirm the isolated Preview has its own namespace and migration. Cloudflare automatically creates a new Durable Object namespace/storage per Preview; do not bind a Production namespace or assume the main Worker's Preview namespace is the same resource.

CI now runs `npx --yes wrangler@4.135.0 deploy --dry-run --config wrangler.preview.toml`. The dry-run successfully bundled this entrypoint (176.38 KiB, 42.16 KiB gzip) and exited without upload. This validates packaging/config parsing only; it does not create the Worker, namespace, migration, Access application, or live RPC path.

## 3. Private reference storage (separate gate)

Do not add an R2 binding until an empty, dedicated Preview bucket has been created and its exact bucket name is confirmed.

Only then add a Preview-only R2 binding named `LUNA_REFERENCE_ASSETS` to the isolated Preview configuration. Do not guess a bucket name, bind the Production bucket, or expose the bucket publicly. Upload only disposable test assets until the real registry and approvals are reviewed.

The current Worker contract is PNG-only and checks the exact object key, object size, custom SHA-256 metadata, PNG signature, and recomputed SHA-256. Offline mocks are not evidence of a live R2 read.

## 4. Validation sequence after dashboard configuration

1. Confirm the main Worker Cloudflare bot comment reports a Preview URL and immutable deployment record for the exact PR head SHA.
2. Run the exact-head main Worker GET health and invalid-token POST smoke. Expected POST: 401 when the Preview secret is configured; 503 only while it is absent.
3. Create/update the isolated budget-admin branch Preview with the explicitly pinned supported CLI: `npx --yes wrangler@4.135.0 preview --config wrangler.preview.toml --name <isolated-preview-name> --json`; authenticate Wrangler through the operator's local Cloudflare login or a narrowly scoped CI token (never paste credentials into chat or commit them). Record and verify its own Preview URL, immutable deployment URL, and commit. Use `preview`, never `deploy`, for this step.
4. Confirm real Cloudflare Access identity and allowlist denial/acceptance against the isolated admin hostname. Do not expose identity tokens or email lists in logs.
5. Confirm admin provision/revoke calls reach only the isolated Preview Durable Object and return `generationStarted: false`.
6. After a dedicated R2 bucket is provisioned, verify a disposable PNG object against the real isolated Preview R2 binding.
7. Confirm image, image-edit, and video routes remain locked with HTTP 423 and no provider invocation.
8. Re-run the Production read-only health/auth check and confirm no Production settings/resources changed.

## 5. Hard stop conditions

Stop and leave visual generation locked if any of these is true:

- No exact-head main Worker Preview URL/deployment record is emitted.
- Wrangler version is below 4.135.0 or not pinned/reproducibly established for Workers Builds.
- The isolated admin Worker Preview has not been created with the explicit `wrangler.preview.toml` config and identified.
- The Preview secret or Access identity is missing.
- The admin allowlist, registry, or policy is absent or malformed.
- The isolated Preview Durable Object migration/binding is not confirmed.
- The dedicated Preview R2 bucket is not verified.
- A real reference object fails any integrity check.
- A test would invoke a paid provider, consume a quota, or touch Production.

No step in this checklist approves LUNA/LEO character references or authorizes a real image/video generation request.


## Worker Preview Durable Object binding correction — 2026-12-02

The admin Worker uses `env.GENERATION_BUDGETS`, not `ctx.exports`. Cloudflare's current Preview rules therefore require the class and migration at the top level **and** the same binding under `[[previews.durable_objects.bindings]]`. Without the Preview binding, `env.GENERATION_BUDGETS` is absent at runtime and the handler correctly fails closed with `PREVIEW_BUDGET_NAMESPACE_UNAVAILABLE`.

- Added the explicit Preview binding to `wrangler.preview.toml`.
- Added a static regression assertion that the Preview binding exists and names the exact class.
- Create the isolated environment with `npx --yes wrangler@4.135.0 preview --config wrangler.preview.toml --name <isolated-preview-name> --json`, not `wrangler deploy`. This pins the minimum supported Preview CLI and returns machine-readable deployment information. Cloudflare automatically provisions a separate SQLite Durable Object namespace/storage for each Preview.
- CI dry-run of `wrangler deploy --dry-run` remains only a packaging/config check; it does not create a Preview or prove its Preview namespace exists.

Official references: [Preview configuration](https://developers.cloudflare.com/workers/previews/configuration/) · [Preview resource isolation](https://developers.cloudflare.com/workers/previews/resources/) · [Wrangler Preview command](https://developers.cloudflare.com/workers/wrangler/commands/workers/).


## Latest CI verification — 2026-12-02

- Latest code head: `d6d60f76b6838d7e78858e567c12683702a3a91f`. A later documentation-only follow-up is `1b2f6e893c283b85fa2d8fcdc93d25b96feb5117`; GitHub compare confirms it changes only this checklist.
- Quality gates run [#46890884264](https://github.com/madahisaeid200-glitch/Luna/actions/runs/46890884264): SUCCESS (exact PR Preview read-only health/auth, Production read-only health/auth, static/QA, and secret-name audit).
- Preview isolation run [#46890884539](https://github.com/madahisaeid200-glitch/Luna/actions/runs/46890884539): SUCCESS. Logs confirm the Durable Object config, Preview entrypoint routing, Access/admin HTTP guards including malformed RPC-result rejection, atomic budget state, provisioning adapter, and generation lock tests passed. The generation-lock test recorded Workers AI calls = 0 and outbound provider calls = 0.
- Exact main Worker Preview smoke: GET returned HTTP 200 (`ok=true`, `aiBinding=true`, `accessConfigured=false`); dummy-token POST returned HTTP 503 because its separate Preview secret is absent. This is an expected fail-closed result, not authenticated Preview access.
- These CI results are deterministic tests and read-only health checks. They do **not** mean the separate `luna-preview-budget-isolated` Worker Preview, its Access application, secrets, registry/policy, or R2 bucket have been provisioned. No live budget has been issued and no media generation has run.


## Cloudflare Access setup for the isolated Preview — verified API contract

The Preview admin handler intentionally requires both `ctx.access.getIdentity()` and an exact `ctx.access.aud === PREVIEW_ACCESS_AUD` match. Cloudflare documents that an authenticated direct Worker invocation receives `ctx.access`, that `aud` is the Access application's audience tag, and that Access can be applied to a Worker with a Preview-only scope. The handler does not trust caller-supplied email or actor fields.

Before the first isolated Preview request:

1. In **Workers & Pages → luna-preview-budget-isolated → Access**, enable Access for **Previews only** (do not attach the policy to Production).
2. Configure an Allow policy limited to the operator identity; separately set the exact same verified email in the Preview's `PREVIEW_ADMIN_ALLOWED_EMAILS` variable.
3. Copy the Access application's Audience (AUD) tag into the Preview-only `PREVIEW_ACCESS_AUD` variable. Do not put the AUD tag in source control if the account treats it as sensitive configuration.
4. Add the required `LUNA_ACCESS_TOKEN` secret only to this isolated Preview using `npx wrangler preview secret put LUNA_ACCESS_TOKEN --name <isolated-preview-name>`; never use `wrangler secret put`, because that command targets a deployed Worker version rather than the isolated branch Preview.
5. Add `LUNA_CHARACTER_REFERENCE_REGISTRY` and `LUNA_BUDGET_POLICY` as Preview variables only after the reference candidate is formally approved and the budget policy has an explicit cap. Keep provider credentials absent; budget provisioning must not start generation.
6. Verify one allowed operator and one non-allowlisted identity. Confirm the wrong AUD and missing secret cases fail closed. Never record identity tokens, secret values, or raw Access headers in CI logs.

Cloudflare's documentation confirms that Access can protect a Worker and its Preview URLs, and that `ctx.access.aud` and `ctx.access.getIdentity()` are available to the directly invoked Worker. References: [Cloudflare Access for Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) · [Worker Preview configuration](https://developers.cloudflare.com/workers/previews/configuration/).
