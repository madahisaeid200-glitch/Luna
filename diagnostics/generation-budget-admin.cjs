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
  if (!ID.test(input.budget_id) || !ID.test(input.candidate_id) ||
      !ID.test(input.approval_record_id) || !ID.test(input.source_lineage_id) ||
      !ID.test(input.request_id) || !['LUNA', 'LEO'].includes(input.character_id) ||
      !SHA256.test(input.reference_sha256) || !OPERATIONS.has(input.operation)) {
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

  const existingIds = Array.isArray(options.existingBudgetIds) ? options.existingBudgetIds : [];
  if (existingIds.includes(input.budget_id)) return deny('BUDGET_ID_ALREADY_EXISTS');
  const existingRequestIds = Array.isArray(options.existingRequestIds) ? options.existingRequestIds : [];
  if (existingRequestIds.includes(input.request_id)) return deny('REQUEST_ID_ALREADY_EXISTS');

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
  if (typeof current.budget_id !== 'string' || !ID.test(current.budget_id) ||
      !Number.isInteger(current.revision) || current.revision < 1) {
    return deny('INVALID_CURRENT_BUDGET_RECORD');
  }
  if (!Number.isInteger(request.expected_revision) || request.expected_revision < 1 ||
      typeof request.actor !== 'string' || !request.actor.trim() || request.actor.trim().length > 128 ||
      typeof request.reason !== 'string' || !request.reason.trim() || request.reason.trim().length > 500) {
    return deny('INVALID_REVOCATION_METADATA');
  }
  if (current.status !== 'ACTIVE') return deny('BUDGET_NOT_ACTIVE_FOR_REVOCATION');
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
