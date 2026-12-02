import assert from "node:assert/strict";
import { DurableObject } from "cloudflare:workers";
import { GenerationBudgetDO } from "../diagnostics/generation-budget-do.mjs";

assert.equal(
  Object.getPrototypeOf(GenerationBudgetDO.prototype),
  DurableObject.prototype,
  "RPC-enabled class must extend Cloudflare's official DurableObject base class"
);

class MockStorage {
  constructor(seed = {}) {
    this.data = new Map(Object.entries(seed));
    this.tail = Promise.resolve();
  }
  async transaction(callback) {
    let release;
    const previous = this.tail;
    this.tail = new Promise(resolve => { release = resolve; });
    await previous;
    const working = new Map(this.data);
    const txn = {
      get: async key => working.get(key),
      put: async (key, value) => { working.set(key, structuredClone(value)); }
    };
    try {
      const value = await callback(txn);
      this.data = working;
      return value;
    } finally {
      release();
    }
  }
}
const now = Date.now();
const digest = "c".repeat(64);
const budget = {
  budget_id: "BUDGET-DO-001", status: "ACTIVE", revision: 3,
  character_id: "LUNA", candidate_id: "LUNA-APPROVED-TEST",
  reference_sha256: digest, approval_record_id: "APPROVAL-TEST",
  source_lineage_id: "LINEAGE-TEST", operation: "source_linked_edit",
  provider: "approved-test-provider", model: "approved-image-model",
  request_id: "REQUEST-DO-001", max_requests: 1,
  expires_at: new Date(now + 60_000).toISOString(), max_cost_usd: 0.08,
  created_at: new Date(now - 60_000).toISOString(), created_by: "test-operator"
};
const claim = {
  budget_id: budget.budget_id, expected_revision: budget.revision,
  character_id: budget.character_id, candidate_id: budget.candidate_id,
  reference_sha256: budget.reference_sha256, approval_record_id: budget.approval_record_id,
  source_lineage_id: budget.source_lineage_id, operation: budget.operation,
  provider: budget.provider, model: budget.model, request_id: budget.request_id,
  estimated_cost_usd: 0.04
};
function makeDO(seed = { ["generation-budget:" + budget.budget_id]: structuredClone(budget) }) {
  const storage = new MockStorage(seed);
  return { object: new GenerationBudgetDO({ storage }, {}), storage };
}

(async () => {
  let { object, storage } = makeDO({});
  let provisioned = await object.provision(budget, "test-operator");
  assert.equal(provisioned.ok, true);
  assert.equal(provisioned.generationStarted, false);
  assert.equal(storage.data.get("generation-budget:" + budget.budget_id).status, "ACTIVE");
  assert.equal(storage.data.get("generation-budget-request:" + budget.request_id).budget_id, budget.budget_id);
  assert.equal(storage.data.get("generation-budget-audit:" + budget.budget_id + ":1").event_type, "BUDGET_PROVISIONED");

  provisioned = await object.provision(budget, "test-operator");
  assert.equal(provisioned.code, "BUDGET_ID_ALREADY_EXISTS");

  const duplicateRequestBudget = { ...budget, budget_id: "BUDGET-DO-002" };
  provisioned = await object.provision(duplicateRequestBudget, "test-operator");
  assert.equal(provisioned.code, "REQUEST_ID_ALREADY_EXISTS");
  assert.equal(storage.data.has("generation-budget:BUDGET-DO-002"), false);

  // Concurrent provisioning with the same request ID must be serialized atomically.
  const { object: concurrentProvisionObject, storage: concurrentProvisionStorage } = makeDO({});
  const concurrentProvision = await Promise.all([
    concurrentProvisionObject.provision(budget, "test-operator"),
    concurrentProvisionObject.provision({ ...budget, budget_id: "BUDGET-DO-003" }, "test-operator")
  ]);
  assert.equal(concurrentProvision.filter(item => item.ok).length, 1);
  assert.equal(concurrentProvision.filter(item => item.code === "REQUEST_ID_ALREADY_EXISTS").length, 1);
  assert.equal(concurrentProvisionStorage.data.size, 3, "only one budget, request index, and audit event may commit");

  provisioned = await object.provision({ ...budget, created_by: "someone-else" }, "test-operator");
  assert.equal(provisioned.code, "INVALID_PROVISIONED_BUDGET");

  let { object: outageObject } = makeDO({});
  outageObject.ctx.storage.transaction = async () => { throw new Error("storage outage"); };
  provisioned = await outageObject.provision(budget, "test-operator");
  assert.equal(provisioned.code, "ATOMIC_BUDGET_STORE_UNAVAILABLE");
  assert.equal(provisioned.generationStarted, false);

  ({ object, storage } = makeDO());
  let result = await object.claim(claim);
  assert.equal(result.ok, true);
  assert.equal(result.generationStarted, false);
  assert.equal((await storage.data.get("generation-budget:" + budget.budget_id)).status, "CONSUMED");
  const auditKey = "generation-budget-audit:" + budget.budget_id + ":4";
  const audit = await storage.data.get(auditKey);
  assert.equal(audit.event_type, "BUDGET_CONSUMED");
  assert.equal(audit.previous_revision, 3);
  assert.equal(audit.revision, 4);
  assert.equal(audit.request_id, claim.request_id);
  assert.equal(audit.consumed_cost_usd, claim.estimated_cost_usd);


  result = await object.claim(claim);
  assert.equal(result.ok, false);
  assert.equal(result.code, "BUDGET_ALREADY_CLAIMED_OR_INACTIVE");

  ({ object } = makeDO());
  result = await object.claim({ ...claim, unexpected_admin_flag: true });
  assert.equal(result.code, "UNKNOWN_CLAIM_FIELD");
  assert.equal(result.httpStatus, 400);
  assert.equal(result.generationStarted, false);

  ({ object } = makeDO());
  result = await object.claim({ ...claim, reference_sha256: "d".repeat(64) });
  assert.equal(result.code, "BUDGET_BINDING_MISMATCH_REFERENCE_SHA256");

  ({ object } = makeDO());
  result = await object.claim({ ...claim, expected_revision: 99 });
  assert.equal(result.code, "BUDGET_REVISION_CONFLICT");

  ({ object } = makeDO());
  result = await object.claim({ ...claim, estimated_cost_usd: 0.081 });
  assert.equal(result.code, "COST_LIMIT_EXCEEDED");

  ({ object } = makeDO({}));
  result = await object.claim(claim);
  assert.equal(result.code, "BUDGET_NOT_FOUND");

  ({ object } = makeDO({ ["generation-budget:" + budget.budget_id]: { ...budget, expires_at: new Date(now - 1000).toISOString() } }));
  result = await object.claim(claim);
  assert.equal(result.code, "BUDGET_INVALID_OR_EXPIRED");

  ({ object } = makeDO({ ["generation-budget:" + budget.budget_id]: { ...budget, max_requests: 2 } }));
  result = await object.claim(claim);
  assert.equal(result.code, "STORED_BUDGET_RECORD_INVALID");

  const revokedRecord = {
    ...budget, status: "REVOKED", revision: budget.revision + 1,
    revoked_at: new Date(now).toISOString(), revoked_by: "preview-operator",
    revocation_reason: "approval withdrawn"
  };
  ({ object } = makeDO({ ["generation-budget:" + budget.budget_id]: revokedRecord }));
  result = await object.claim(claim);
  assert.equal(result.code, "BUDGET_ALREADY_CLAIMED_OR_INACTIVE");
  assert.equal(result.generationStarted, false);

  ({ object } = makeDO({ ["generation-budget:" + budget.budget_id]: {
    ...revokedRecord, revocation_reason: " "
  } }));
  result = await object.claim(claim);
  assert.equal(result.code, "STORED_BUDGET_RECORD_INVALID");
  assert.equal(result.generationStarted, false);

  ({ object } = makeDO({ ["generation-budget:" + budget.budget_id]: { ...budget, unexpected_admin_flag: true } }));
  result = await object.claim(claim);
  assert.equal(result.code, "STORED_BUDGET_RECORD_INVALID");
  assert.equal(result.generationStarted, false);

  ({ object } = makeDO({ ["generation-budget:" + budget.budget_id]: { ...budget, created_by: "   " } }));
  result = await object.claim(claim);
  assert.equal(result.code, "STORED_BUDGET_RECORD_INVALID");

  ({ object } = makeDO({ ["generation-budget:" + budget.budget_id]: { ...budget, candidate_id: undefined } }));
  result = await object.claim(claim);
  assert.equal(result.code, "STORED_BUDGET_RECORD_INVALID");

  ({ object, storage } = makeDO());
  const pair = await Promise.all([object.claim(claim), object.claim(claim)]);
  assert.equal(pair.filter(x => x.ok).length, 1, "exactly one concurrent request may consume the budget");
  assert.ok(pair.every(x => x.generationStarted === false));
  assert.equal((await storage.data.get("generation-budget:" + budget.budget_id)).revision, 4);
  assert.equal(storage.data.size, 2, "budget transition and one audit event commit together");
  assert.equal((await storage.data.get("generation-budget-audit:" + budget.budget_id + ":4")).event_type, "BUDGET_CONSUMED");


  const failedStore = new GenerationBudgetDO({ storage: { transaction: async () => { throw new Error("simulated storage outage"); } } }, {});
  result = await failedStore.claim(claim);
  assert.equal(result.code, "ATOMIC_BUDGET_STORE_UNAVAILABLE");
  assert.equal(result.httpStatus, 503);
  assert.equal(result.generationStarted, false);

  // A failure after the budget write but before the audit write must roll back both.
  class FailSecondPutStorage extends MockStorage {
    async transaction(callback) {
      let release;
      const previous = this.tail;
      this.tail = new Promise(resolve => { release = resolve; });
      await previous;
      const working = new Map(this.data);
      let writes = 0;
      const txn = {
        get: async key => working.get(key),
        put: async (key, value) => {
          writes += 1;
          if (writes === 2) throw new Error("simulated audit write failure");
          working.set(key, structuredClone(value));
        }
      };
      try {
        const value = await callback(txn);
        this.data = working;
        return value;
      } finally {
        release();
      }
    }
  }
  const rollbackStorage = new FailSecondPutStorage({
    ["generation-budget:" + budget.budget_id]: structuredClone(budget)
  });
  const rollbackObject = new GenerationBudgetDO({ storage: rollbackStorage }, {});
  result = await rollbackObject.claim(claim);
  assert.equal(result.code, "ATOMIC_BUDGET_STORE_UNAVAILABLE");
  assert.equal(result.generationStarted, false);
  assert.equal(rollbackStorage.data.size, 1);
  assert.equal(rollbackStorage.data.get("generation-budget:" + budget.budget_id).status, "ACTIVE");
  assert.equal(rollbackStorage.data.has(auditKey), false);

  // Internal RPC-only revocation is atomic, audited, revision-bound, and one-way.
  ({ object, storage } = makeDO());
  const revoked = await object.revoke(budget.budget_id, budget.revision, "preview-operator", "Reference approval withdrawn");
  assert.equal(revoked.ok, true);
  assert.equal(revoked.generationStarted, false);
  assert.equal(revoked.revision, budget.revision + 1);
  const revokedStored = storage.data.get("generation-budget:" + budget.budget_id);
  assert.equal(revokedStored.status, "REVOKED");
  assert.equal(revokedStored.revoked_by, "preview-operator");
  assert.equal(revokedStored.revocation_reason, "Reference approval withdrawn");
  const revokeAudit = storage.data.get("generation-budget-audit:" + budget.budget_id + ":" + (budget.revision + 1));
  assert.equal(revokeAudit.event_type, "BUDGET_REVOKED");
  assert.equal(revokeAudit.previous_revision, budget.revision);
  const repeatRevoke = await object.revoke(budget.budget_id, budget.revision + 1, "preview-operator", "repeat");
  assert.equal(repeatRevoke.code, "BUDGET_NOT_ACTIVE_FOR_REVOCATION");

  ({ object, storage } = makeDO());
  const staleRevoke = await object.revoke(budget.budget_id, budget.revision + 1, "preview-operator", "stale");
  assert.equal(staleRevoke.code, "BUDGET_REVISION_CONFLICT");
  assert.equal(storage.data.get("generation-budget:" + budget.budget_id).status, "ACTIVE");

  ({ object, storage } = makeDO());
  const terminalRace = await Promise.all([
    object.revoke(budget.budget_id, budget.revision, "preview-operator", "race revoke"),
    object.claim(claim)
  ]);
  assert.equal(terminalRace.filter(item => item.ok).length, 1, "claim and revoke must have exactly one winning terminal transition");
  assert.equal(terminalRace.every(item => item.generationStarted === false), true);
  const terminalRecord = storage.data.get("generation-budget:" + budget.budget_id);
  assert.ok(["CONSUMED", "REVOKED"].includes(terminalRecord.status));
  assert.equal(storage.data.size, 2, "one terminal transition and exactly one audit event must commit");

  ({ object } = makeDO());
  const invalidRevoke = await object.revoke(budget.budget_id, budget.revision, "preview-operator", "bad" + String.fromCharCode(10) + "reason");
  assert.equal(invalidRevoke.code, "INVALID_REVOCATION_METADATA");
  assert.equal(invalidRevoke.generationStarted, false);

  const responseObject = makeDO().object;
  let response = await responseObject.fetch(new Request("https://budget-do.invalid/claim", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(claim)
  }));
  assert.equal(response.status, 200);
  let payload = await response.json();
  assert.equal(payload.generationStarted, false);

  response = await responseObject.fetch(new Request("https://budget-do.invalid/claim", { method: "GET" }));
  assert.equal(response.status, 405);
  response = await responseObject.fetch(new Request("https://budget-do.invalid/provision", { method: "POST", body: JSON.stringify({ budget }) }));
  assert.equal(response.status, 404);
  response = await responseObject.fetch(new Request("https://budget-do.invalid/revoke", { method: "POST", body: "{}" }));
  assert.equal(response.status, 404);
  response = await responseObject.fetch(new Request("https://budget-do.invalid/not-claim", { method: "POST", body: "{}" }));
  assert.equal(response.status, 404);
  response = await responseObject.fetch(new Request("https://budget-do.invalid/claim", { method: "POST", body: "{" }));
  assert.equal(response.status, 400);

  console.log("DURABLE_OBJECT_ATOMIC_BUDGET_STATE: PASS (provision, claim, revoke, replay, revision, expiry, schema, cost, mismatch, concurrent claim/revoke, storage outage, audit rollback, HTTP guards)");
  console.log("MOCK TRANSACTION TEST ONLY: NO CLOUDFLARE NAMESPACE, PROVIDER, SECRET, OR GENERATION CALL.");
})().catch(error => { console.error(error); process.exitCode = 1; });
