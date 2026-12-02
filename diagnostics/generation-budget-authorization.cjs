'use strict';

/**
 * Offline contract for a one-shot generation budget.
 * No storage, network, provider, or secret access is performed here.
 * Time is read from the system clock unless options.now is injected for deterministic tests.
 * Production must supply an atomic durable claim (e.g. a Durable Object transaction).
 */
const SHA256 = /^[a-f0-9]{64}$/;
const OPERATIONS = new Set(['source_linked_edit', 'image_to_video']);

function deny(code) { return { ok: false, code, generationStarted: false }; }

async function authorizeOneShotGenerationBudget(request, budget, options = {}) {
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const atomicClaim = options.atomicClaim;

  if (!request || typeof request !== 'object' || Array.isArray(request)) return deny('INVALID_REQUEST');
  if (!budget || typeof budget !== 'object' || Array.isArray(budget)) return deny('INVALID_BUDGET');
  if (typeof atomicClaim !== 'function') return deny('ATOMIC_CLAIM_REQUIRED');

  const requiredBudget = [
    'budget_id', 'status', 'character_id', 'candidate_id', 'reference_sha256',
    'approval_record_id', 'source_lineage_id', 'operation', 'provider', 'model',
    'request_id', 'max_requests', 'expires_at', 'max_cost_usd', 'revision'
  ];
  for (const key of requiredBudget) {
    if (budget[key] === undefined || budget[key] === null || budget[key] === '') {
      return deny('BUDGET_FIELD_MISSING_' + key.toUpperCase());
    }
  }
  const requiredRequest = [
    'character_id', 'candidate_id', 'reference_sha256', 'approval_record_id',
    'source_lineage_id', 'operation', 'provider', 'model', 'request_id',
    'estimated_cost_usd'
  ];
  for (const key of requiredRequest) {
    if (request[key] === undefined || request[key] === null || request[key] === '') {
      return deny('REQUEST_FIELD_MISSING_' + key.toUpperCase());
    }
  }

  if (budget.status !== 'ACTIVE') return deny('BUDGET_NOT_ACTIVE');
  if (!['LUNA', 'LEO'].includes(budget.character_id) ||
      !['LUNA', 'LEO'].includes(request.character_id)) return deny('INVALID_CHARACTER');
  if (!OPERATIONS.has(budget.operation) || !OPERATIONS.has(request.operation)) return deny('INVALID_OPERATION');
  if (!SHA256.test(budget.reference_sha256) || !SHA256.test(request.reference_sha256)) return deny('INVALID_REFERENCE_DIGEST');
  if (!Number.isInteger(budget.max_requests) || budget.max_requests !== 1) return deny('BUDGET_MUST_BE_ONE_SHOT');
  if (!Number.isInteger(budget.revision) || budget.revision < 1) return deny('INVALID_BUDGET_REVISION');
  if (!Number.isFinite(Date.parse(budget.expires_at)) || Date.parse(budget.expires_at) <= now) return deny('BUDGET_EXPIRED');
  if (!Number.isFinite(budget.max_cost_usd) || budget.max_cost_usd <= 0 ||
      !Number.isFinite(request.estimated_cost_usd) || request.estimated_cost_usd <= 0) {
    return deny('INVALID_COST_LIMIT');
  }
  if (request.estimated_cost_usd > budget.max_cost_usd) return deny('COST_LIMIT_EXCEEDED');

  const boundFields = [
    'character_id', 'candidate_id', 'reference_sha256', 'approval_record_id',
    'source_lineage_id', 'operation', 'provider', 'model', 'request_id'
  ];
  for (const key of boundFields) {
    if (request[key] !== budget[key]) return deny('BUDGET_BINDING_MISMATCH_' + key.toUpperCase());
  }

  let claimed;
  try {
    // Match the Durable Object /claim payload exactly: the atomic store
    // must re-check every bound field rather than trusting this preflight.
    claimed = await atomicClaim({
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
    });
  } catch {
    return deny('ATOMIC_CLAIM_FAILED');
  }
  if (claimed !== true) return deny('BUDGET_ALREADY_CLAIMED_OR_CONFLICT');

  return {
    ok: true,
    code: 'ONE_SHOT_BUDGET_CLAIMED_GENERATION_NOT_STARTED',
    budget_id: budget.budget_id,
    request_id: budget.request_id,
    max_cost_usd: budget.max_cost_usd,
    generationStarted: false
  };
}

module.exports = { authorizeOneShotGenerationBudget };
