import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { GenerationBudgetDO } from "../diagnostics/generation-budget-do.mjs";

const require = createRequire(import.meta.url);
const { authorizeOneShotGenerationBudget } = require("../diagnostics/generation-budget-authorization.cjs");

class Storage {
  constructor(record) {
    this.data = new Map([["generation-budget:" + record.budget_id, structuredClone(record)]]);
    this.key = "generation-budget:" + record.budget_id;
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

const now = Date.now();
const budget = {
  budget_id: "BUDGET-ADAPTER-001",
  status: "ACTIVE",
  revision: 5,
  character_id: "LUNA",
  candidate_id: "LUNA-APPROVED-ADAPTER-TEST",
  reference_sha256: "e".repeat(64),
  approval_record_id: "APPROVAL-ADAPTER-TEST",
  source_lineage_id: "LINEAGE-ADAPTER-TEST",
  operation: "source_linked_edit",
  provider: "approved-test-provider",
  model: "approved-image-model",
  request_id: "REQUEST-ADAPTER-001",
  max_requests: 1,
  expires_at: new Date(now + 60_000).toISOString(),
  max_cost_usd: 0.10,
  created_at: new Date(now - 60_000).toISOString(),
  created_by: "test-operator"
};
const request = {
  character_id: budget.character_id,
  candidate_id: budget.candidate_id,
  reference_sha256: budget.reference_sha256,
  approval_record_id: budget.approval_record_id,
  source_lineage_id: budget.source_lineage_id,
  operation: budget.operation,
  provider: budget.provider,
  model: budget.model,
  request_id: budget.request_id,
  estimated_cost_usd: 0.04
};

const storage = new Storage(budget);
const object = new GenerationBudgetDO({ storage }, {});
const atomicClaim = async payload => {
  const result = await object.claim(payload);
  return result.ok === true;
};

const result = await authorizeOneShotGenerationBudget(request, budget, { now, atomicClaim });
assert.equal(result.ok, true);
assert.equal(result.generationStarted, false);
assert.equal(storage.data.get(storage.key).status, "CONSUMED");
assert.equal(storage.data.get(storage.key).revision, 6);
assert.equal(storage.data.get(storage.key).consumed_request_id, request.request_id);
assert.equal(storage.data.get(storage.key).consumed_cost_usd, request.estimated_cost_usd);
const auditKey = "generation-budget-audit:" + budget.budget_id + ":6";
assert.equal(storage.data.get(auditKey).event_type, "BUDGET_CONSUMED");
assert.equal(storage.data.get(auditKey).revision, 6);

const replay = await authorizeOneShotGenerationBudget(request, budget, { now, atomicClaim });
assert.equal(replay.ok, false);
assert.equal(replay.code, "BUDGET_ALREADY_CLAIMED_OR_CONFLICT");
assert.equal(replay.generationStarted, false);

// Race two independent preflight requests against the same one-shot record.
const raceBudget = { ...budget, budget_id: "BUDGET-ADAPTER-RACE-001", request_id: "REQUEST-ADAPTER-RACE-001" };
const raceRequest = { ...request, request_id: raceBudget.request_id };
const raceStorage = new Storage(raceBudget);
const raceObject = new GenerationBudgetDO({ storage: raceStorage }, {});
const raceClaim = async payload => (await raceObject.claim(payload)).ok === true;
const raceResults = await Promise.all([
  authorizeOneShotGenerationBudget(raceRequest, raceBudget, { now, atomicClaim: raceClaim }),
  authorizeOneShotGenerationBudget(raceRequest, raceBudget, { now, atomicClaim: raceClaim })
]);
assert.equal(raceResults.filter(item => item.ok).length, 1);
assert.equal(raceResults.filter(item => !item.ok).length, 1);
assert.equal(raceStorage.data.get(raceStorage.key).status, "CONSUMED");
assert.equal(raceStorage.data.get(raceStorage.key).revision, raceBudget.revision + 1);
assert.equal(raceResults.every(item => item.generationStarted === false), true);
assert.equal(raceStorage.data.size, 2, "exactly one atomic audit event accompanies the winning claim");

console.log("BUDGET_VALIDATOR_TO_DURABLE_OBJECT_ADAPTER: PASS (real class + serialized mock storage, concurrent validator race)");
console.log("MOCK STORAGE ONLY: NO CLOUDFLARE NAMESPACE, PROVIDER, SECRET, OR GENERATION CALL.");
