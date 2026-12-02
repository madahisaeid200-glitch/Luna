const assert = require('node:assert/strict');
const { authorizeOneShotGenerationBudget } =
  require('../diagnostics/generation-budget-authorization.cjs');

const now = Date.parse('2026-11-30T12:00:00Z');
const digest = 'a'.repeat(64);
const budget = {
  budget_id: 'BUDGET-ONE-SHOT-001', status: 'ACTIVE',
  character_id: 'LUNA', candidate_id: 'LUNA-APPROVED-001',
  reference_sha256: digest, approval_record_id: 'APPROVAL-001',
  source_lineage_id: 'LINEAGE-001', operation: 'source_linked_edit',
  provider: 'approved-test-provider', model: 'approved-image-model',
  request_id: 'REQUEST-001', max_requests: 1,
  expires_at: '2026-11-30T13:00:00Z', max_cost_usd: 0.05, revision: 7
};
const request = {
  character_id: 'LUNA', candidate_id: 'LUNA-APPROVED-001',
  reference_sha256: digest, approval_record_id: 'APPROVAL-001',
  source_lineage_id: 'LINEAGE-001', operation: 'source_linked_edit',
  provider: 'approved-test-provider', model: 'approved-image-model',
  request_id: 'REQUEST-001', estimated_cost_usd: 0.03
};

function freshClaim() {
  const claimed = new Set();
  return async input => {
    // Synchronous check-and-set models the required atomic storage primitive.
    if (claimed.has(input.budget_id)) return false;
    claimed.add(input.budget_id);
    return true;
  };
}
async function rejected(req, b, options, code) {
  const result = await authorizeOneShotGenerationBudget(req, b, options);
  assert.equal(result.ok, false);
  assert.equal(result.code, code);
  assert.equal(result.generationStarted, false);
}

(async () => {
  const claimState = freshClaim();
  let claimPayload;
  const claim = async input => {
    claimPayload = structuredClone(input);
    return claimState(input);
  };
  let result = await authorizeOneShotGenerationBudget(request, budget, { now, atomicClaim: claim });
  assert.equal(result.ok, true);
  assert.equal(result.code, 'ONE_SHOT_BUDGET_CLAIMED_GENERATION_NOT_STARTED');
  assert.equal(result.generationStarted, false);
  assert.deepEqual(claimPayload, {
    budget_id: budget.budget_id,
    expected_revision: budget.revision,
    character_id: request.character_id,
    candidate_id: request.candidate_id,
    reference_sha256: request.reference_sha256,
    approval_record_id: request.approval_record_id,
    source_lineage_id: request.source_lineage_id,
    operation: request.operation,
    provider: request.provider,
    model: request.model,
    request_id: request.request_id,
    estimated_cost_usd: request.estimated_cost_usd
  }, 'atomic claim payload must match the Durable Object /claim contract exactly');

  result = await authorizeOneShotGenerationBudget(request, budget, { now, atomicClaim: claim });
  assert.equal(result.ok, false);
  assert.equal(result.code, 'BUDGET_ALREADY_CLAIMED_OR_CONFLICT');

  await rejected(request, budget, { now }, 'ATOMIC_CLAIM_REQUIRED');
  await rejected(request, { ...budget, status: 'REVOKED' }, { now, atomicClaim: freshClaim() }, 'BUDGET_NOT_ACTIVE');
  await rejected(request, { ...budget, expires_at: '2026-11-30T11:59:59Z' }, { now, atomicClaim: freshClaim() }, 'BUDGET_EXPIRED');
  await rejected({ ...request, estimated_cost_usd: 0.06 }, budget, { now, atomicClaim: freshClaim() }, 'COST_LIMIT_EXCEEDED');
  await rejected({ ...request, reference_sha256: 'b'.repeat(64) }, budget, { now, atomicClaim: freshClaim() }, 'BUDGET_BINDING_MISMATCH_REFERENCE_SHA256');
  await rejected({ ...request, provider: 'unapproved-provider' }, budget, { now, atomicClaim: freshClaim() }, 'BUDGET_BINDING_MISMATCH_PROVIDER');
  await rejected(request, { ...budget, max_requests: 2 }, { now, atomicClaim: freshClaim() }, 'BUDGET_MUST_BE_ONE_SHOT');
  await rejected(request, budget, { now, atomicClaim: async () => { throw new Error('store unavailable'); } }, 'ATOMIC_CLAIM_FAILED');

  const concurrentClaim = freshClaim();
  const pair = await Promise.all([
    authorizeOneShotGenerationBudget(request, budget, { now, atomicClaim: concurrentClaim }),
    authorizeOneShotGenerationBudget(request, budget, { now, atomicClaim: concurrentClaim })
  ]);
  assert.equal(pair.filter(x => x.ok).length, 1, 'Only one concurrent claimant may win in the atomic mock');
  assert.ok(pair.every(x => x.generationStarted === false));

  console.log('ONE_SHOT_BUDGET_CONTRACT: PASS (binding, expiry, cost ceiling, replay, concurrent claim)');
  console.log('NO NETWORK, PROVIDER, SECRET, STORAGE, OR GENERATION CALLS WERE MADE.');
})().catch(error => { console.error(error); process.exitCode = 1; });
