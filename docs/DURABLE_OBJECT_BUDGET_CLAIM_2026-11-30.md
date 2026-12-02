# Durable Object atomic budget claim — implementation checkpoint

This milestone adds an isolated SQLite-backed Durable Object class, RPC-only provisioning/revocation methods, and deterministic mock-storage tests. The branch's dedicated `worker.preview.js` admin routes call the RPC methods after Access identity and allowlist checks, but the separate Worker/namespace has not been deployed or live-tested. The public Worker claim path and media-generation routes remain disconnected and locked; no generation can start.

## Design
- One budget record is stored under `generation-budget:<budget_id>` in the Durable Object's private storage.
- The only exposed route is `POST /claim`; there is deliberately no public budget-creation or mutation route.
- The claim reads the stored record, checks ACTIVE status, exact revision, expiry, one-shot limit, cost ceiling, and all reference/approval/lineage/provider/model/request bindings inside one `storage.transaction()`.
- The same transaction marks the record CONSUMED and increments its revision.
- Replays, stale revisions, concurrent claims, mismatches, expired records, and storage failures fail closed.
- Success returns `generationStarted: false`. It only consumes an allowance; it never calls a provider.

## Not yet implemented
1. Trusted, audited administrative provisioning/revocation of budget records.
2. A dedicated Preview-only SQLite Durable Object namespace and Wrangler binding.
3. A Worker-side authenticated integration that first verifies the character registry and then claims the budget.
4. Real Cloudflare concurrency/rollback tests in an isolated Preview namespace.
5. A separate explicit user authorization before any generation attempt.

The mock test verifies the code's transaction contract but is not proof of deployed Cloudflare concurrency behavior. A separate adapter test invokes the actual validator and Durable Object class together against serialized mock storage, proving that the validator emits the exact `/claim` payload and that replay is rejected. This remains a mock integration test, not a live Cloudflare namespace test. The adapter test also races two validator calls against one shared mock record and asserts exactly one successful claim, one rejection, and a single revision increment. No Wrangler migration, namespace, binding, secret, production Worker, or provider route is changed here.


## Stored-record schema hardening — 2026-11-30

- The claim path now validates the complete stored budget record against an exact allowlist before trusting it. ACTIVE and CONSUMED records have separate permitted schemas; malformed identifiers, digest, operation, provider/model, request ID, expiry, cost, creation metadata, or unknown properties fail closed.
- Added tests for unexpected persisted fields and blank creator metadata. A valid CONSUMED record remains recognizable for replay rejection.
- This is code plus mock-storage test coverage only. It does not add provisioning, authentication, persistence outside the isolated class, Cloudflare namespace/binding, Worker wiring, provider access, or generation.


## Atomic consumption audit — 2026-11-30

- A successful one-shot claim now writes the CONSUMED budget record and a separate immutable-shaped audit event in the same Durable Object storage transaction.
- The event records event/budget IDs, previous and resulting revisions, request ID, character/reference/approval/lineage identifiers, operation, provider/model, consumed estimate, and server timestamp. It contains no secret values.
- If either write fails, the transaction must roll back as a unit; the claim returns a fail-closed storage error and never starts generation.
- Mock transaction tests assert one audit event accompanies the single winning claim, including a concurrent claim race. This is not yet a real Cloudflare SQLite namespace test.

- Added a failure-injection test that throws on the second transactional write (the audit event). It verifies the claim fails closed, the ACTIVE budget remains unchanged, and no audit row is left behind in the mock transaction. This exercises rollback semantics in the mock only; Cloudflare SQLite behavior still needs an isolated live Preview test.

- The stored-record validator recognizes the exact terminal REVOKED schema. A valid revoked record is treated as inactive; malformed revocation metadata remains a stored-record integrity failure. The internal Durable Object revocation transition is now implemented and mock-tested, but is not yet wired to Worker code or a live Cloudflare namespace.


## Internal atomic provisioning primitive — 2026-12-01

- Added `GenerationBudgetDO.provision(record, actor)` as an internal Durable Object RPC method; no HTTP `/provision` route was added.
- The method accepts only a fully schema-valid ACTIVE record whose `created_by` matches the authenticated actor supplied by its caller.
- Inside one storage transaction it checks both the budget key and a dedicated request-ID index, then writes the ACTIVE record, uniqueness index, and provisioning audit event atomically.
- Duplicate budget IDs, duplicate request IDs, malformed records, actor mismatch, and storage errors fail closed. The method always returns `generationStarted: false`.
- Mock tests cover successful provisioning, duplicate budget/request IDs, actor mismatch, and storage outage. They do not prove deployed Cloudflare SQLite behavior.
- Important: this RPC primitive is not yet called by Worker code. The Worker has no Durable Object namespace binding, no authenticated administrative endpoint, and no real Preview namespace. No live budget can be provisioned until those separately reviewed pieces exist.

## Internal atomic revocation primitive — 2026-12-01

- Added `GenerationBudgetDO.revoke(budgetId, expectedRevision, actor, reason)` as an internal RPC-only method; there is deliberately no public `/revoke` HTTP route.
- The method validates the active stored record, exact expected revision, bounded actor/reason metadata, and performs `ACTIVE -> REVOKED` plus an audit write inside one storage transaction.
- A claim racing a revocation serializes through the same transaction mechanism; exactly one terminal transition may win. Repeated, stale, malformed, consumed, and revoked requests fail closed.
- The caller is responsible for deriving the actor from the same invocation's Cloudflare Access identity and enforcing the explicit operator allowlist. The method itself does not authenticate callers.
- Regression tests use serialized mock storage only. No Cloudflare Access app, Preview namespace, Worker RPC wiring, provider, or generation route is configured or enabled.


## Cloudflare SQLite/RPC compatibility correction — 2026-12-02

- The Durable Object now extends the official `DurableObject` base class, enabling its public `provision` and `revoke` methods as RPC calls on the stub.
- All atomic methods use `ctx.storage.transaction(async () => ...)` and access `ctx.storage.get/put` inside the transaction callback, following the current SQLite-backed storage API guidance. The legacy `txn` object is not used.
- Unit mocks were updated to the same callback shape. This is still mock verification; real Cloudflare SQLite concurrency and rollback remain untested until the isolated Preview namespace is configured.
- References: [RPC methods](https://developers.cloudflare.com/durable-objects/best-practices/create-durable-object-stubs-and-send-requests/) · [SQLite storage transactions](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/).
