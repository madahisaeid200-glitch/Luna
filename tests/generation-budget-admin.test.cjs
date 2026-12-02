'use strict';

const assert = require('node:assert/strict');
const { prepareBudgetProvision, prepareBudgetRevocation } =
  require('../diagnostics/generation-budget-admin.cjs');

const now = Date.parse('2026-11-30T12:00:00Z');
const digest = 'e'.repeat(64);
const input = {
  budget_id: 'BUDGET-PREVIEW-001',
  character_id: 'LUNA',
  candidate_id: 'LUNA-APPROVED-TEST',
  reference_sha256: digest,
  approval_record_id: 'APPROVAL-TEST-001',
  source_lineage_id: 'LINEAGE-TEST-001',
  operation: 'source_linked_edit',
  provider: 'test-provider',
  model: 'test-image-model',
  request_id: 'REQUEST-PREVIEW-001',
  expires_at: new Date(now + 10 * 60_000).toISOString(),
  max_cost_usd: 0.04
};
const policy = {
  maxCostUsd: 0.05,
  maxLifetimeMs: 15 * 60_000,
  allowedProviders: [{ provider: 'test-provider', models: ['test-image-model'] }]
};
function registryFixture() {
  return {
    schema_version: 1,
    revision: 4,
    candidates: [{
      character_id: 'LUNA', candidate_id: input.candidate_id,
      sha256: digest, status: 'APPROVED',
      approval_record_id: input.approval_record_id,
      source_lineage_id: input.source_lineage_id
    }],
    approvals: [{
      approval_record_id: input.approval_record_id,
      status: 'APPROVED', character_id: 'LUNA',
      candidate_id: input.candidate_id, sha256: digest,
      approved_by: 'user-explicit-approval', approved_at: '2026-11-30T11:00:00Z'
    }],
    lineage: [{
      lineage_id: input.source_lineage_id, character_id: 'LUNA',
      candidate_id: input.candidate_id, operation: 'original_capture',
      parent_sha256: null
    }]
  };
}
function provision(overrides = {}, registry = registryFixture(), options = {}) {
  return prepareBudgetProvision({ ...input, ...overrides }, registry, policy, {
    now, actor: 'preview-operator', existingBudgetIds: [], existingRequestIds: [], ...options
  });
}

(() => {
  let result = provision();
  assert.equal(result.ok, true);
  assert.equal(result.code, 'BUDGET_PROPOSAL_VALID_NOT_PERSISTED');
  assert.equal(result.record.status, 'ACTIVE');
  assert.equal(result.record.revision, 1);
  assert.equal(result.record.max_requests, 1);
  assert.equal(result.record.created_by, 'preview-operator');
  assert.equal(result.audit.outcome, 'VALIDATION_ONLY');
  assert.equal(result.generationStarted, false);

  assert.equal(prepareBudgetProvision(input, registryFixture(), policy, {
    now, actor: 'preview-operator', existingBudgetIds: []
  }).code, 'TRUSTED_UNIQUENESS_SNAPSHOT_REQUIRED');
  assert.equal(prepareBudgetProvision(input, registryFixture(), policy, {
    now, actor: 'preview-operator', atomicUniquenessEnforced: true
  }).ok, true, 'atomic writer may replace preflight ID snapshots only when it enforces uniqueness transactionally');
  assert.equal(prepareBudgetProvision(input, registryFixture(), policy, {
    now, actor: 'preview-operator', existingBudgetIds: [], atomicUniquenessEnforced: true
  }).code, 'TRUSTED_UNIQUENESS_SNAPSHOT_REQUIRED', 'partial snapshots must never be treated as trusted');
  assert.equal(provision({}, registryFixture(), { existingRequestIds: ['!malformed!'] }).code, 'TRUSTED_UNIQUENESS_SNAPSHOT_REQUIRED');
  assert.equal(provision({}, registryFixture(), { existingBudgetIds: [input.budget_id] }).code, 'BUDGET_ID_ALREADY_EXISTS');
  assert.equal(provision({}, registryFixture(), { existingRequestIds: [input.request_id] }).code, 'REQUEST_ID_ALREADY_EXISTS');
  assert.equal(prepareBudgetProvision(input, registryFixture(), policy, { now }).code, 'AUTHENTICATED_ACTOR_REQUIRED');
  assert.equal(provision({ reference_sha256: 'f'.repeat(64) }).code, 'CANDIDATE_NOT_EXACTLY_APPROVED');
  assert.equal(provision({ provider: 'unknown-provider' }).code, 'PROVIDER_OR_MODEL_NOT_ALLOWLISTED');
  assert.equal(provision({ max_cost_usd: 0.051 }).code, 'PROVISION_COST_OUT_OF_POLICY');
  assert.equal(provision({ expires_at: new Date(now + 16 * 60_000).toISOString() }).code, 'PROVISION_EXPIRY_OUT_OF_POLICY');
  assert.equal(provision({ budget_id: input.budget_id, unexpected: true }).code, 'UNKNOWN_PROVISION_FIELD');
  assert.equal(provision({ budget_id: 123 }).code, 'INVALID_PROVISION_BINDING');
  assert.equal(provision({ candidate_id: { toString: () => input.candidate_id } }).code, 'INVALID_PROVISION_BINDING');
  assert.equal(provision({ reference_sha256: { toString: () => digest } }).code, 'INVALID_PROVISION_BINDING');
  assert.equal(provision({ provider: 42 }).code, 'INVALID_PROVISION_BINDING');
  assert.equal(provision({ model: {} }).code, 'INVALID_PROVISION_BINDING');
  assert.equal(provision({}, { ...registryFixture(), candidates: [{ ...registryFixture().candidates[0], status: 'EXPERIMENTAL' }] }).code, 'CANDIDATE_NOT_EXACTLY_APPROVED');
  assert.equal(provision({}, { ...registryFixture(), approvals: [] }).code, 'TRUSTED_REGISTRY_INVALID');
  assert.equal(provision({}, { ...registryFixture(), lineage: [] }).code, 'TRUSTED_REGISTRY_INVALID');

  const active = { ...result.record, revision: 5 };
  const revoked = prepareBudgetRevocation(active, {
    expected_revision: 5, actor: 'preview-operator', reason: 'approval withdrawn'
  }, { now: now + 1000 });
  assert.equal(revoked.ok, true);
  assert.equal(revoked.record.status, 'REVOKED');
  assert.equal(revoked.record.revision, 6);
  assert.equal(revoked.record.revoked_by, 'preview-operator');
  assert.equal(revoked.audit.outcome, 'VALIDATION_ONLY');

  assert.equal(prepareBudgetRevocation(active, {
    expected_revision: 4, actor: 'preview-operator', reason: 'stale revision'
  }, { now }).code, 'BUDGET_REVISION_CONFLICT');
  assert.equal(prepareBudgetRevocation({ ...active, status: 'CONSUMED' }, {
    expected_revision: 5, actor: 'preview-operator', reason: 'too late'
  }, { now }).code, 'BUDGET_NOT_ACTIVE_FOR_REVOCATION');
  assert.equal(prepareBudgetRevocation(active, {
    expected_revision: 5, actor: '', reason: 'missing actor'
  }, { now }).code, 'INVALID_REVOCATION_METADATA');
  assert.equal(prepareBudgetRevocation(active, {
    expected_revision: 5, actor: 'preview-operator', reason: 'ok', extra: true
  }, { now }).code, 'UNKNOWN_REVOCATION_FIELD');
  assert.equal(prepareBudgetRevocation({ ...active, budget_id: undefined }, {
    expected_revision: 5, actor: 'preview-operator', reason: 'invalid record'
  }, { now }).code, 'INVALID_CURRENT_BUDGET_RECORD');
  assert.equal(prepareBudgetRevocation({ ...active, revision: 0 }, {
    expected_revision: 0, actor: 'preview-operator', reason: 'invalid revision'
  }, { now }).code, 'INVALID_CURRENT_BUDGET_RECORD');
  assert.equal(prepareBudgetRevocation({ ...active, injected: true }, {
    expected_revision: 5, actor: 'preview-operator', reason: 'unknown persisted field'
  }, { now }).code, 'INVALID_CURRENT_BUDGET_RECORD');
  assert.equal(prepareBudgetRevocation({ ...active, candidate_id: 123 }, {
    expected_revision: 5, actor: 'preview-operator', reason: 'wrong field type'
  }, { now }).code, 'INVALID_CURRENT_BUDGET_RECORD');
  assert.equal(prepareBudgetRevocation(active, {
    expected_revision: 5, actor: '  preview-operator  ', reason: '  approval withdrawn  '
  }, { now }).record.revoked_by, 'preview-operator');
  assert.equal(prepareBudgetRevocation(active, {
    expected_revision: 5, actor: 'preview-operator', reason: 'ok'
  }, { now: 1e100 }).code, 'INVALID_VALIDATION_CLOCK');
  assert.equal(prepareBudgetRevocation(active, {
    expected_revision: 5, actor: ' '.repeat(1000000), reason: 'ok'
  }, { now }).code, 'INVALID_REVOCATION_METADATA');
  assert.equal(prepareBudgetRevocation(active, {
    expected_revision: 5, actor: 'preview' + String.fromCharCode(10) + 'operator', reason: 'ok'
  }, { now }).code, 'INVALID_REVOCATION_METADATA');
  assert.equal(prepareBudgetRevocation(active, {
    expected_revision: 5, actor: 'preview-operator', reason: 'ok'.repeat(251)
  }, { now }).code, 'INVALID_REVOCATION_METADATA');
  assert.equal(prepareBudgetRevocation(active, {
    expected_revision: 5, actor: 'preview-operator', reason: 'approval' + String.fromCharCode(0) + 'withdrawn'
  }, { now }).code, 'INVALID_REVOCATION_METADATA');

  console.log('BUDGET_ADMIN_VALIDATION: PASS (registry match, allowlists, uniqueness, cost, expiry, revocation schema, record integrity, primitive input types, revision, clock)');
  console.log('PURE PROPOSAL TEST ONLY: NO STORAGE WRITE, AUTHENTICATION, CLOUDFLARE API, SECRET, OR GENERATION CALL.');
})();
