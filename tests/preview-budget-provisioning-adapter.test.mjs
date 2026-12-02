import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { GenerationBudgetDO } from "../diagnostics/generation-budget-do.mjs";

const require = createRequire(import.meta.url);
const { resolvePreviewAdminIdentity } = require("../diagnostics/preview-admin-access.cjs");
const { prepareBudgetProvision } = require("../diagnostics/generation-budget-admin.cjs");

class MockStorage {
  constructor() {
    this.data = new Map();
    this.tail = Promise.resolve();
    this.working = null;
  }
  async get(key) {
    return (this.working || this.data).get(key);
  }
  async put(key, value) {
    (this.working || this.data).set(key, structuredClone(value));
  }
  async transaction(callback) {
    let release;
    const previous = this.tail;
    this.tail = new Promise(resolve => { release = resolve; });
    await previous;
    this.working = new Map(this.data);
    try {
      const result = await callback();
      this.data = this.working;
      return result;
    } finally {
      this.working = null;
      release();
    }
  }
}

const now = Date.parse("2026-12-01T10:00:00Z");
const digest = "f".repeat(64);
const input = {
  budget_id: "BUDGET-ADMIN-INTEGRATION-001",
  character_id: "LEO",
  candidate_id: "LEO-APPROVED-INTEGRATION",
  reference_sha256: digest,
  approval_record_id: "APPROVAL-INTEGRATION-001",
  source_lineage_id: "LINEAGE-INTEGRATION-001",
  operation: "source_linked_edit",
  provider: "test-provider",
  model: "test-image-model",
  request_id: "REQUEST-ADMIN-INTEGRATION-001",
  expires_at: new Date(now + 5 * 60_000).toISOString(),
  max_cost_usd: 0.03
};
const registry = {
  schema_version: 1, revision: 1,
  candidates: [{
    character_id: "LEO", candidate_id: input.candidate_id, sha256: digest,
    status: "APPROVED", approval_record_id: input.approval_record_id,
    source_lineage_id: input.source_lineage_id
  }, {
    character_id: "LEO", candidate_id: "LEO-SOURCE-INTEGRATION",
    sha256: "a".repeat(64), status: "EXPERIMENTAL",
    approval_record_id: null, source_lineage_id: null
  }],
  approvals: [{
    approval_record_id: input.approval_record_id, status: "APPROVED",
    character_id: "LEO", candidate_id: input.candidate_id, sha256: digest,
    approved_by: "explicit-test-approval", approved_at: "2026-12-01T09:00:00Z"
  }],
  lineage: [{
    lineage_id: input.source_lineage_id, character_id: "LEO",
    candidate_id: input.candidate_id, operation: "source_linked_edit",
    parent_candidate_id: "LEO-SOURCE-INTEGRATION",
    parent_sha256: "a".repeat(64)
  }]
};
const policy = {
  maxCostUsd: 0.05, maxLifetimeMs: 10 * 60_000,
  allowedProviders: [{ provider: "test-provider", models: ["test-image-model"] }]
};

const denied = await resolvePreviewAdminIdentity(undefined, ["owner@example.com"]);
assert.equal(denied.ok, false);
assert.equal(denied.code, "CLOUDFLARE_ACCESS_CONTEXT_REQUIRED");

const outsider = await resolvePreviewAdminIdentity({
  getIdentity: async () => ({ email: "outsider@example.com" })
}, ["owner@example.com"]);
assert.equal(outsider.ok, false);
assert.equal(outsider.code, "PREVIEW_ADMIN_NOT_ALLOWLISTED");

const identity = await resolvePreviewAdminIdentity({
  getIdentity: async () => ({ email: " OWNER@EXAMPLE.COM " })
}, ["owner@example.com"]);
assert.equal(identity.ok, true);

const noIdentityMethod = await resolvePreviewAdminIdentity({}, ["owner@example.com"]);
assert.equal(noIdentityMethod.ok, false);
assert.equal(noIdentityMethod.code, "CLOUDFLARE_ACCESS_CONTEXT_REQUIRED");

const identityLookupFailure = await resolvePreviewAdminIdentity({
  getIdentity: async () => { throw new Error("simulated Access identity failure"); }
}, ["owner@example.com"]);
assert.equal(identityLookupFailure.ok, false);
assert.equal(identityLookupFailure.code, "CLOUDFLARE_ACCESS_IDENTITY_UNAVAILABLE");

for (const malformedIdentity of [null, [], {}, { email: "not-an-email" }, { email: "owner@example.com\\nattacker@example.com" }]) {
  const result = await resolvePreviewAdminIdentity({
    getIdentity: async () => malformedIdentity
  }, ["owner@example.com"]);
  assert.equal(result.ok, false, "malformed Access identity must fail closed");
  assert.equal(result.code, "CLOUDFLARE_ACCESS_IDENTITY_INVALID");
}

for (const malformedAllowlist of [undefined, [], [" "], ["owner@example.com", "not-an-email"]]) {
  const result = await resolvePreviewAdminIdentity({
    getIdentity: async () => ({ email: "owner@example.com" })
  }, malformedAllowlist);
  assert.equal(result.ok, false, "missing or malformed allowlist must fail closed");
  assert.equal(result.code, "PREVIEW_ADMIN_ALLOWLIST_NOT_CONFIGURED");
}

assert.equal(identity.principal.actor, "owner@example.com");
assert.equal(identity.principal.authentication, "cloudflare-access");
assert.equal(Object.isFrozen(identity.principal), true, "resolved principal must be immutable");

const proposal = prepareBudgetProvision(input, registry, policy, {
  now, actor: identity.principal.actor,
  existingBudgetIds: [], existingRequestIds: []
});
assert.equal(proposal.ok, true);
assert.equal(proposal.generationStarted, false);
assert.equal(proposal.record.created_by, "owner@example.com");

const storage = new MockStorage();
const object = new GenerationBudgetDO({ storage }, {});
const persisted = await object.provision(proposal.record, identity.principal.actor);
assert.equal(persisted.ok, true);
assert.equal(persisted.generationStarted, false);
assert.equal(storage.data.get("generation-budget:" + input.budget_id).status, "ACTIVE");
assert.equal(storage.data.get("generation-budget-request:" + input.request_id).budget_id, input.budget_id);
const audit = storage.data.get("generation-budget-audit:" + input.budget_id + ":1");
assert.equal(audit.event_type, "BUDGET_PROVISIONED");
assert.equal(audit.created_by, "owner@example.com");

const replay = await object.provision(proposal.record, identity.principal.actor);
assert.equal(replay.ok, false);
assert.equal(replay.code, "BUDGET_ID_ALREADY_EXISTS");

const revoked = await object.revoke(input.budget_id, 1, identity.principal.actor, "Preview integration test cleanup");
assert.equal(revoked.ok, true);
assert.equal(revoked.generationStarted, false);
assert.equal(storage.data.get("generation-budget:" + input.budget_id).status, "REVOKED");
assert.equal(storage.data.get("generation-budget:" + input.budget_id).revoked_by, "owner@example.com");
assert.equal(storage.data.get("generation-budget-audit:" + input.budget_id + ":2").event_type, "BUDGET_REVOKED");

const actorMismatch = await object.provision({
  ...proposal.record, budget_id: "BUDGET-ADMIN-INTEGRATION-002",
  request_id: "REQUEST-ADMIN-INTEGRATION-002"
}, "untrusted-browser-actor");
assert.equal(actorMismatch.ok, false);
assert.equal(actorMismatch.code, "INVALID_PROVISIONED_BUDGET");

assert.equal(storage.data.size, 4, "one budget, one request index, and provision/revocation audit events only");
console.log("PREVIEW ADMIN-TO-DO PROVISIONING ADAPTER: PASS (Cloudflare Access identity helper, allowlist, trusted registry/policy validation, atomic DO provisioning/revocation, audit, replay, actor binding)");
console.log("MOCK INTEGRATION ONLY: no live Access application, Cloudflare namespace, secret, provider, or generation call.");
