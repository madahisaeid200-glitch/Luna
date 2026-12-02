'use strict';

const SHA256 = /^[a-f0-9]{64}$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/;
const OPERATIONS = new Set(['source_linked_edit', 'image_to_video']);
const REVOCATION_FIELDS = new Set(['expected_revision', 'actor', 'reason']);
const PROVISION_FIELDS = new Set([
  'budget_id', 'character_id', 'candidate_id', 'reference_sha256',
  'approval_record_id', 'source_lineage_id', 'operation', 'provider',
  'model', 'request_id', 'expires_at', 'max_cost_usd'
]);

function deny(code) {
  return { ok: false, code, generationStarted: false };
}

function exactKeys(value, allowed) {
  return Object.keys(value).every(key => allowed.has(key));
}

const ACTIVE_RECORD_FIELDS = new Set([
  'budget_id', 'status', 'revision', 'character_id', 'candidate_id',
  'reference_sha256', 'approval_record_id', 'source_lineage_id', 'operation',
  'provider', 'model', 'request_id', 'max_requests', 'expires_at',
  'max_cost_usd', 'created_at', 'created_by'
]);

function validActiveRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record) ||
      Object.keys(record).length !== ACTIVE_RECORD_FIELDS.size ||
      !exactKeys(record, ACTIVE_RECORD_FIELDS)) return false;
  return record.status === 'ACTIVE' &&
    typeof record.budget_id === 'string' && ID.test(record.budget_id) &&
    Number.isInteger(record.revision) && record.revision >= 1 &&
    ['LUNA', 'LEO'].includes(record.character_id) &&
    typeof record.candidate_id === 'string' && ID.test(record.candidate_id) &&
    typeof record.reference_sha256 === 'string' && SHA256.test(record.reference_sha256) &&
    typeof record.approval_record_id === 'string' && ID.test(record.approval_record_id) &&
    typeof record.source_lineage_id === 'string' && ID.test(record.source_lineage_id) &&
    OPERATIONS.has(record.operation) &&
    typeof record.provider === 'string' && !!record.provider.trim() && record.provider.length <= 128 &&
    typeof record.model === 'string' && !!record.model.trim() && record.model.length <= 256 &&
    typeof record.request_id === 'string' && ID.test(record.request_id) &&
    record.max_requests === 1 &&
    typeof record.expires_at === 'string' && Number.isFinite(Date.parse(record.expires_at)) &&
    Number.isFinite(record.max_cost_usd) && record.max_cost_usd > 0 &&
    typeof record.created_at === 'string' && Number.isFinite(Date.parse(record.created_at)) &&
    typeof record.created_by === 'string' && !!record.created_by.trim() && record.created_by.length <= 128;
}

/**
 * Pure proposal validator. It does not write storage, authenticate an operator,
 * or create a budget. The caller must supply trusted registry and policy data.
 */
function prepareBudgetProvision(input, registry, policy, options = {}) {
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  if (!Number.isFinite(new Date(now).getTime())) return deny('INVALID_VALIDATION_CLOCK');
  if (!input || typeof input !== 'object' || Array.isArray(input)) return deny('INVALID_PROVISION_REQUEST');
  if (!exactKeys(input, PROVISION_FIELDS)) return deny('UNKNOWN_PROVISION_FIELD');
  for (const key of PROVISION_FIELDS) {
    if (input[key] === undefined || input[key] === null || input[key] === '') {
      return deny('PROVISION_FIELD_MISSING_' + key.toUpperCase());
    }
  }
  if (typeof options.actor !== 'string' || !options.actor.trim() || options.actor.length > 128) {
    return deny('AUTHENTICATED_ACTOR_REQUIRED');
  }
  if (!policy || typeof policy !== 'object' || !Array.isArray(policy.allowedProviders) ||
      !Number.isFinite(policy.maxCostUsd) || policy.maxCostUsd <= 0 ||
      !Number.isFinite(policy.maxLifetimeMs) || policy.maxLifetimeMs <= 0) {
    return deny('INVALID_TRUSTED_POLICY');
  }
  if (typeof input.budget_id !== 'string' || !ID.test(input.budget_id) ||
      typeof input.candidate_id !== 'string' || !ID.test(input.candidate_id) ||
      typeof input.approval_record_id !== 'string' || !ID.test(input.approval_record_id) ||
      typeof input.source_lineage_id !== 'string' || !ID.test(input.source_lineage_id) ||
      typeof input.request_id !== 'string' || !ID.test(input.request_id) ||
      typeof input.character_id !== 'string' || !['LUNA', 'LEO'].includes(input.character_id) ||
      typeof input.reference_sha256 !== 'string' || !SHA256.test(input.reference_sha256) ||
      typeof input.operation !== 'string' || !OPERATIONS.has(input.operation) ||
      typeof input.provider !== 'string' || !input.provider.trim() || input.provider.length > 128 ||
      typeof input.model !== 'string' || !input.model.trim() || input.model.length > 256 ||
      typeof input.expires_at !== 'string') {
    return deny('INVALID_PROVISION_BINDING');
  }
  if (!Number.isFinite(input.max_cost_usd) || input.max_cost_usd <= 0 ||
      input.max_cost_usd > policy.maxCostUsd) return deny('PROVISION_COST_OUT_OF_POLICY');

  const expiry = Date.parse(input.expires_at);
  if (!Number.isFinite(expiry) || expiry <= now || expiry - now > policy.maxLifetimeMs) {
    return deny('PROVISION_EXPIRY_OUT_OF_POLICY');
  }

  const providerPolicy = policy.allowedProviders.find(x => x &&
    x.provider === input.provider && Array.isArray(x.models) && x.models.includes(input.model));
  if (!providerPolicy) return deny('PROVIDER_OR_MODEL_NOT_ALLOWLISTED');

  const { validateCharacterReferenceRegistry } = require('./character-reference-registry.cjs');
  const registryCheck = validateCharacterReferenceRegistry(registry);
  if (!registryCheck.ok) return deny('TRUSTED_REGISTRY_INVALID');

  const candidateMatches = registry.candidates.filter(x =>
    x.character_id === input.character_id && x.candidate_id === input.candidate_id);
  if (candidateMatches.length !== 1) return deny('APPROVED_CANDIDATE_NOT_UNIQUE');
  const candidate = candidateMatches[0];
  if (candidate.status !== 'APPROVED' || candidate.sha256 !== input.reference_sha256 ||
      candidate.approval_record_id !== input.approval_record_id ||
      candidate.source_lineage_id !== input.source_lineage_id) {
    return deny('CANDIDATE_NOT_EXACTLY_APPROVED');
  }

  const approvals = registry.approvals.filter(x =>
    x.approval_record_id === input.approval_record_id);
  if (approvals.length !== 1 || approvals[0].status !== 'APPROVED' ||
      approvals[0].character_id !== input.character_id ||
      approvals[0].candidate_id !== input.candidate_id ||
      approvals[0].sha256 !== input.reference_sha256) {
    return deny('APPROVAL_EVIDENCE_MISMATCH');
  }

  const lineage = registry.lineage.filter(x =>
    x.lineage_id === input.source_lineage_id);
  if (lineage.length !== 1 || lineage[0].character_id !== input.character_id ||
      lineage[0].candidate_id !== input.candidate_id ||
      !['original_capture', 'source_linked_edit'].includes(lineage[0].operation)) {
    return deny('SOURCE_LINEAGE_MISMATCH');
  }

  // Uniqueness is a trusted precondition, not an optional convenience.
  // Missing or malformed snapshots must fail closed; this pure validator still
  // cannot prevent races unless the eventual writer enforces uniqueness atomically.
  const existingIds = options.existingBudgetIds;
  const existingRequestIds = options.existingRequestIds;
  const atomicUniquenessEnforced = options.atomicUniquenessEnforced === true;
  const anyUniquenessSnapshot = existingIds !== undefined || existingRequestIds !== undefined;
  const hasUniquenessSnapshot = Array.isArray(existingIds) && Array.isArray(existingRequestIds);
  if ((!hasUniquenessSnapshot && !atomicUniquenessEnforced) ||
      (anyUniquenessSnapshot && !hasUniquenessSnapshot)) {
    return deny('TRUSTED_UNIQUENESS_SNAPSHOT_REQUIRED');
  }
  if (hasUniquenessSnapshot &&
      (existingIds.some(id => typeof id !== 'string' || !ID.test(id)) ||
       existingRequestIds.some(id => typeof id !== 'string' || !ID.test(id)))) {
    return deny('TRUSTED_UNIQUENESS_SNAPSHOT_REQUIRED');
  }
  if (hasUniquenessSnapshot &&
      (existingIds.includes(input.budget_id) || existingRequestIds.includes(input.request_id))) {
    return deny(existingIds.includes(input.budget_id) ? 'BUDGET_ID_ALREADY_EXISTS' : 'REQUEST_ID_ALREADY_EXISTS');
  }
  // This flag is only valid when the caller immediately persists through a
  // writer that enforces both IDs atomically in the same storage transaction.

  const record = {
    budget_id: input.budget_id,
    status: 'ACTIVE',
    revision: 1,
    character_id: input.character_id,
    candidate_id: input.candidate_id,
    reference_sha256: input.reference_sha256,
    approval_record_id: input.approval_record_id,
    source_lineage_id: input.source_lineage_id,
    operation: input.operation,
    provider: input.provider,
    model: input.model,
    request_id: input.request_id,
    max_requests: 1,
    expires_at: new Date(expiry).toISOString(),
    max_cost_usd: input.max_cost_usd,
    created_at: new Date(now).toISOString(),
    created_by: options.actor
  };
  return {
    ok: true,
    code: 'BUDGET_PROPOSAL_VALID_NOT_PERSISTED',
    generationStarted: false,
    record,
    audit: {
      event: 'BUDGET_PROVISION_PROPOSED',
      actor: options.actor,
      at: record.created_at,
      budget_id: record.budget_id,
      character_id: record.character_id,
      candidate_id: record.candidate_id,
      reference_sha256: record.reference_sha256,
      approval_record_id: record.approval_record_id,
      source_lineage_id: record.source_lineage_id,
      provider: record.provider,
      model: record.model,
      max_cost_usd: record.max_cost_usd,
      expires_at: record.expires_at,
      outcome: 'VALIDATION_ONLY'
    }
  };
}

/**
 * Pure revocation transition validator. It returns a proposed next record;
 * a trusted caller must commit it with compare-and-swap/transaction semantics.
 */
function prepareBudgetRevocation(current, request, options = {}) {
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  if (!Number.isFinite(new Date(now).getTime())) return deny('INVALID_VALIDATION_CLOCK');
  if (!current || typeof current !== 'object' || Array.isArray(current) ||
      !request || typeof request !== 'object' || Array.isArray(request)) {
    return deny('INVALID_REVOCATION_REQUEST');
  }
  if (!exactKeys(request, REVOCATION_FIELDS)) return deny('UNKNOWN_REVOCATION_FIELD');
  if (!current || typeof current !== 'object' || Array.isArray(current)) {
    return deny('INVALID_CURRENT_BUDGET_RECORD');
  }
  if (current.status !== 'ACTIVE') return deny('BUDGET_NOT_ACTIVE_FOR_REVOCATION');
  if (!validActiveRecord(current)) return deny('INVALID_CURRENT_BUDGET_RECORD');
  if (!Number.isInteger(request.expected_revision) || request.expected_revision < 1 ||
      typeof request.actor !== 'string' || request.actor.length > 128 || !request.actor.trim() ||
      /[\x00-\x1f\x7f]/.test(request.actor) ||
      typeof request.reason !== 'string' || request.reason.length > 500 || !request.reason.trim() ||
      /[\x00-\x1f\x7f]/.test(request.reason)) {
    return deny('INVALID_REVOCATION_METADATA');
  }
  if (current.revision !== request.expected_revision) return deny('BUDGET_REVISION_CONFLICT');
  const actor = request.actor.trim();
  const reason = request.reason.trim();
  const revokedAt = new Date(now).toISOString();
  const record = {
    ...current,
    status: 'REVOKED',
    revision: current.revision + 1,
    revoked_at: revokedAt,
    revoked_by: actor,
    revocation_reason: reason
  };
  return {
    ok: true,
    code: 'BUDGET_REVOCATION_PROPOSAL_VALID_NOT_PERSISTED',
    generationStarted: false,
    record,
    audit: {
      event: 'BUDGET_REVOCATION_PROPOSED',
      actor,
      at: revokedAt,
      budget_id: current.budget_id,
      previous_revision: current.revision,
      revision: record.revision,
      reason: record.revocation_reason,
      outcome: 'VALIDATION_ONLY'
    }
  };
}

module.exports = { prepareBudgetProvision, prepareBudgetRevocation };
