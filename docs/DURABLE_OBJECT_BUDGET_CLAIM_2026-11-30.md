# Durable Object atomic budget claim — implementation checkpoint

This milestone adds an isolated SQLite-backed Durable Object class and deterministic mock-transaction tests. It is not wired to the Worker, has no namespace binding, and cannot start media generation.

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
