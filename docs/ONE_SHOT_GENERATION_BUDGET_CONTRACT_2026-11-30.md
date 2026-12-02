# One-shot generation budget contract — 2026-11-30

Status: offline contract and tests only. This is not a deployed budget service and does not authorize any media generation. The validator performs no storage, network, provider, or secret access; it reads the system clock for expiry checks unless a deterministic `options.now` value is injected.

## Required behavior
A future generation attempt must be bound to one exact:
- approved character reference (character, candidate, SHA-256, approval record, source lineage);
- operation, provider, and model;
- request ID and budget ID;
- expiry and hard maximum cost.

Only a single request is permitted. The authorization function validates all bindings and then delegates the final check-and-consume operation to an injected atomic claim. A successful result means only that the one-shot allowance was claimed; it explicitly returns `generationStarted: false`. The injected claim receives the complete Durable Object `/claim` payload, including the exact reference/approval/lineage/provider/model bindings and estimated cost; the atomic store must independently re-check these values against its stored record.

## Atomicity requirement
Do not implement the final claim using ordinary Cloudflare KV read-then-write. KV is not a compare-and-swap transaction and concurrent requests could both observe an unused allowance. The production implementation must use a durable atomic primitive (for example, a Durable Object transaction) that verifies the expected budget revision, unused state, request ID, and expiry and marks the allowance consumed in one transaction.

If the atomic store is unavailable, conflicting, or uncertain, fail closed. Never retry the claim automatically and never switch provider/model. A new attempt requires a new explicit one-shot authorization.

## Cost and security rules
- `max_requests` must equal 1.
- Estimated cost must be positive and no greater than the explicit ceiling.
- Budget binds the exact candidate digest, approval, lineage, operation, provider, model, and request ID.
- No credential, image bytes, signed URL, or provider secret belongs in the budget record or logs.
- A successful claim is not permission to start a provider call in this milestone. A separate, reviewed integration and explicit user authorization would still be required.

## Verification
Run `node tests/generation-budget-authorization.test.cjs` and `node tests/generation-budget-do.test.mjs`.

The offline authorization contract accepts an injected `now` value for deterministic tests; when omitted, it reads the runtime clock via `Date.now()`. The Durable Object independently uses its runtime clock to enforce budget expiry inside the atomic transaction.

The Durable Object test uses an in-memory serialized mock transaction. It covers successful consumption, replay, revision conflicts, expiry, cost ceiling, binding mismatch, concurrent claim attempts, simulated storage outage, and HTTP method/path/JSON guards. It does not prove Cloudflare Durable Object behavior or production persistence.

## Current project disposition
LUNA/LEO references remain unapproved in the checked-in registry example. The Worker generation barrier remains HTTP 423. No KV binding, Durable Object namespace/binding, provider integration, secret, deployment, or generation quota is changed by this contract.
