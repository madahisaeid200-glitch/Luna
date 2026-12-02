# LUNA one-shot generation budget provisioning and revocation contract

Status: Preview-only admin routes and Durable Object RPC methods are implemented in this branch and mock-tested; no live Preview deployment or Cloudflare namespace has been configured or validated.

## Purpose and trust boundary

The isolated `GenerationBudgetDO` exposes an HTTP `POST /claim` operation and internal RPC-only `provision(record, actor)` and `revoke(budgetId, expectedRevision, actor, reason)` methods. The dedicated `worker.preview.js` entrypoint invokes the administrative RPC methods only after same-invocation Cloudflare Access identity and allowlist checks. This branch code is not deployed; no public creation or revocation route exists and no generation permission is granted.

A budget record is a narrowly scoped, single-use authorization envelope. It is not a general account balance, provider credential, or permission to generate on its own. A successful atomic claim still returns `generationStarted: false`; a separate explicit generation authorization and provider invocation gate remain mandatory.

## Required provisioning authority

1. Provisioning must run out-of-band from the public Worker request path, using an authenticated operator identity with least-privilege access to the dedicated Preview namespace.
2. The provisioning command/tool must require an explicit approval record and exact immutable bindings: budget ID, character ID, candidate ID, reference SHA-256, approval record ID, source-lineage ID, operation, provider, model, request ID, expiry, maximum cost, and revision.
3. The tool must verify the current approved character registry itself from trusted storage; it must not accept a browser-supplied `APPROVED` flag as evidence.
4. Provisioning must reject unknown fields, duplicate budget IDs, malformed identifiers/digests, unsupported operations, non-positive or over-policy cost limits, expiry outside the configured short lifetime, and any request whose reference/approval/lineage tuple does not match exactly.
5. The initial record must be written once with `status: ACTIVE`, `revision: 1`, and `max_requests: 1`. Re-provisioning an existing ID is a hard conflict, never an overwrite.
6. The tool must emit an audit event containing operator identity, timestamp, budget ID, exact binding identifiers, cost ceiling, expiry, and outcome. It must never log access tokens, provider credentials, or other secret values.

## Revocation

- Revocation is an authenticated, out-of-band administrative operation; there is no public HTTP revocation endpoint.
- It must atomically read the record, require an exact expected revision, change `ACTIVE` to `REVOKED`, increment revision, and record revocation actor/time/reason.
- Revocation of a missing, consumed, already-revoked, or stale-revision record must fail closed; successful transitions produce an audit event.
- A claim racing a revocation must serialize through the same Durable Object storage transaction. Exactly one terminal transition may win; the losing operation must observe the new state and fail.
- Revocation cannot restore a consumed allowance or make a new request eligible.

## Record invariants

- `budget_id` is unique and immutable.
- `character_id` is exactly `LUNA` or `LEO`.
- `reference_sha256` is lowercase 64-character SHA-256.
- `approval_record_id` and `source_lineage_id` identify trusted, matching registry entries.
- `operation` is allow-listed; provider and model are exact, policy-approved values.
- `request_id` is unique and bound to one request.
- `max_requests` is exactly 1; no partial consumption or reset.
- `max_cost_usd` is positive and bounded by a separately configured policy ceiling.
- `expires_at` is short-lived and checked against server time inside the atomic transaction.
- State transitions are append-audited and monotonic: `ACTIVE -> CONSUMED` or `ACTIVE -> REVOKED`. No transition returns to ACTIVE.

## Deployment sequence and hard stops

1. Keep the current public Worker and Production configuration unchanged.
2. Create a dedicated Preview-only SQLite Durable Object namespace, separate from Production and from any shared Preview registry data.
3. Bind only that namespace to the Preview Worker; do not add the binding to Production until a separate review and explicit authorization.
4. Implement and test the out-of-band provisioning/revocation tool before wiring the claim endpoint.
5. Test provision/claim/replay/revoke/race/expiry/cost-ceiling behavior against the real isolated Preview namespace, including transaction rollback and concurrent claim-versus-revoke.
6. Wire the Worker to verify the trusted character registry first, then claim the exact one-shot budget. Never accept budget data or approval status supplied only by the browser.
7. Keep all media-generation routes blocked until a separate, explicit generation authorization gate is reviewed and enabled.

## Current implementation status

- The isolated Durable Object exposes only `POST /claim` over HTTP; internal RPC-only `provision(record, actor)` and `revoke(budgetId, expectedRevision, actor, reason)` methods are implemented, with no public creation or revocation routes.
- The Preview-only caller exists in `worker.preview.js` and `diagnostics/preview-budget-admin-handler.mjs`, but no Cloudflare Access application, Preview namespace deployment, or live Cloudflare concurrency test exists. A dedicated Preview Wrangler config and SQLite migration are present in the branch but have not been deployed.
- The Preview admin routes are wired to the Durable Object RPC methods in branch code. The public Worker claim path and media-generation routes are not wired to claim or consume these budgets.
- No provider request, media generation, Production change, or secret access is authorized by this design document.
- A passing validator or consumed budget is not proof that generation has started or is permitted.

## Acceptance tests required before implementation is considered complete

- Provision succeeds once for an exact registry-approved tuple and is auditable.
- Duplicate ID, wrong character, wrong digest, missing approval/lineage, unsupported provider/model/operation, unknown fields, invalid cost, and invalid expiry are rejected without writing.
- Re-provision cannot overwrite an existing record.
- Revocation requires the exact current revision and leaves an immutable audit record.
- Concurrent claim/claim allows exactly one claim.
- Concurrent claim/revoke allows exactly one terminal transition.
- Expired, revoked, consumed, stale-revision, and malformed records never authorize a claim.
- Storage transaction failure is treated as unknown outcome and never followed by an automatic retry or provider call.
- Tests use a dedicated Preview namespace and do not access Production data or AI bindings.

## Cloudflare Access identity boundary (Preview design)

The administrative caller must obtain its actor identity from the Cloudflare platform context for the same Worker invocation. For a Worker directly protected by a Cloudflare Access application, the supported integration is `ctx.access` followed by `await ctx.access.getIdentity()`. Cloudflare documents that `ctx.access` is undefined when Access did not authenticate the invocation. Do not trust an email header, browser body field, query parameter, or caller-supplied `actor` string as proof of identity.

The new `diagnostics/preview-admin-access.cjs` helper is a fail-closed adapter for this boundary:
- It accepts only a platform-provided Access context with `getIdentity()`.
- It requires a non-empty, explicitly configured email allowlist.
- It derives the audit actor from the returned identity email, normalizes case/whitespace, and rejects identities outside the allowlist.
- Missing context, missing allowlist, malformed identity, identity lookup failure, and non-allowlisted identity all deny.
- The helper is not wired into the Worker or any provisioning operation. Its tests use a mocked `ctx.access`; they do not prove that a live Access application is configured.

Before any administrative integration, the Preview Worker must be placed behind a dedicated Cloudflare Access application and the owner must configure the exact allowed operator email(s). Confirm that every reachable Worker hostname is protected; an unprotected alternate route would bypass this trust boundary. Do not rely on unsigned identity headers. Cloudflare's documented `ctx.access` identity mechanism applies to the directly authenticated Worker invocation and is not automatically propagated through Service Bindings or RPC calls; any downstream service boundary needs its own authenticated design.

Official references:
- Cloudflare Workers: Access identity via `ctx.access`: https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- Cloudflare One: Access JWT validation, issuer/audience/expiry requirements and Worker guidance: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/

## Updated status after identity-boundary tests

- Added a small fail-closed identity adapter and unit tests for missing Access context, allowlist configuration, unauthorized email, normalization, malformed identity, and platform lookup failure.
- Added the tests to the pull-request quality workflow.
- This is a tested adapter contract only. No Access application, allowlist secret/variable, Worker route, admin API, Durable Object namespace, or Cloudflare configuration has been created or changed.
- Provisioning and revocation remain non-operational; no budget is persisted, no generation is enabled, and no provider is called.


## Internal revocation implementation update — 2026-12-01

- Added an internal Durable Object revocation method that atomically checks the active record and expected revision, transitions it to REVOKED, and appends the audit event in the same transaction.
- Added mock regression coverage for repeated/stale revocation and the race between claim and revoke. The winner is the only terminal state transition; no generation is started.
- Added an offline integration test connecting the Cloudflare Access identity adapter, registry/policy validator, and internal provisioning/revocation methods.
- These tests use mocked identity and storage. They do not authenticate a real operator, provision a live budget, or configure/deploy Cloudflare infrastructure.


## Preview-only Access-gated admin route implementation — 2026-12-01

- Added `diagnostics/preview-budget-admin-handler.mjs`, imported only by `worker.preview.js`. It handles exactly `POST /__admin/budgets/provision` and `POST /__admin/budgets/revoke`; non-admin paths are delegated to the existing Worker handler.
- The admin handler derives the actor only from `ctx.access.getIdentity()`, checks the explicit `PREVIEW_ADMIN_ALLOWED_EMAILS` allowlist, pins `ctx.access.aud` to the configured `PREVIEW_ACCESS_AUD`, and fails closed if Access identity, audience, or the Durable Object binding is missing.
- Provisioning requires trusted JSON settings `LUNA_CHARACTER_REFERENCE_REGISTRY` and `LUNA_BUDGET_POLICY`. The pure validator may omit ID snapshots only on this internal path because the immediately following Durable Object transaction atomically enforces both budget-ID and request-ID uniqueness.
- Revocation accepts only `budget_id`, `expected_revision`, and `reason`; the actor is never accepted from the browser. Both RPC paths catch binding failures and return a closed 503 response. The route imposes JSON content-type and 16 KiB body limits.
- Added offline route tests for missing/unauthorized Access identity, missing namespace/trusted settings, provision/revoke actor binding, strict request shape, method/content-type/body-size limits, and ensuring rejected requests never reach the Durable Object.
- This is branch-only code and mock-tested route logic. The dedicated Preview Worker, Cloudflare Access application, allowlist variable, trusted registry/policy variables, and SQLite namespace have **not** been configured or deployed. Do not treat the admin endpoints as operational until the Preview hostname is protected by Cloudflare Access and those exact variables/binding are configured and tested in the live isolated Preview environment.
- Production `worker.js` and `wrangler.toml` remain unchanged. The Preview route only provisions or revokes budget records; it never invokes a provider or starts media generation.


## RPC runtime correction — 2026-12-02

- Runtime review against Cloudflare's current Durable Objects RPC contract found that the class must extend the built-in `DurableObject` base for public methods to be exposed as RPC methods.
- Updated `GenerationBudgetDO` to import `DurableObject` from `cloudflare:workers` and call `super(ctx, env)`. The Preview admin handler's `stub.provision()` and `stub.revoke()` calls now target a class using the documented RPC base.
- Added a Node-only test loader for the Cloudflare built-in module and an explicit prototype assertion. This makes the mock unit tests verify the inheritance contract; it does not emulate Cloudflare's real RPC transport or replace a live Preview test.
- The existing mock-storage tests continue to verify transaction logic only. A live isolated Preview deployment is still required to validate the actual namespace, binding, migration, and RPC transport.


## Cloudflare SQLite transaction and RPC runtime alignment — 2026-12-02

- `GenerationBudgetDO` extends the official `DurableObject` base class from `cloudflare:workers`, so public methods `provision` and `revoke` are exposed as RPC methods on the namespace stub. Node tests use a test-only module loader shim; deployed Workers resolve the platform built-in.
- Provision, claim, and revoke now use `ctx.storage.transaction(async () => ...)` with `ctx.storage.get/put` calls inside the callback. This follows the current SQLite-backed Durable Object guidance: the legacy `txn` object is obsolete for SQLite-backed classes and storage operations on `ctx.storage` are included in the transaction.
- Offline mock tests were updated to model this documented callback/API shape. They remain simulations, not proof of Cloudflare's actual SQLite concurrency or rollback behavior.
- Official references: [Durable Object RPC methods](https://developers.cloudflare.com/durable-objects/best-practices/create-durable-object-stubs-and-send-requests/) and [SQLite-backed Durable Object transactions](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/).
