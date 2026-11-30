/**
 * LUNA/LEO reference preflight.
 * Pure local validation only: no network, filesystem, secrets, or provider access.
 * Fail closed until an exact candidate + digest + approval record exists.
 */
'use strict';

const SHA256 = /^[a-f0-9]{64}$/;

function reject(code) {
  return { ok: false, code };
}

function validateCharacterReferenceRequest(request, registry, options = {}) {
  const maxBudget = Number.isInteger(options.maxBudget) ? options.maxBudget : 1;

  if (!request || typeof request !== 'object' || Array.isArray(request)) {
    return reject('INVALID_REQUEST');
  }
  if (!registry || typeof registry !== 'object' || Array.isArray(registry)) {
    return reject('INVALID_REGISTRY');
  }

  const required = [
    'character_id',
    'candidate_id',
    'reference_sha256',
    'reference_status',
    'approval_record_id',
    'operation',
    'request_budget'
  ];
  for (const key of required) {
    if (request[key] === undefined || request[key] === null || request[key] === '') {
      return reject('MISSING_' + key.toUpperCase());
    }
  }

  if (!['LUNA', 'LEO'].includes(request.character_id)) {
    return reject('INVALID_CHARACTER');
  }
  if (typeof request.candidate_id !== 'string' ||
      typeof request.approval_record_id !== 'string') {
    return reject('INVALID_IDENTIFIER');
  }
  if (!SHA256.test(request.reference_sha256)) {
    return reject('INVALID_REFERENCE_DIGEST');
  }
  if (request.reference_status !== 'APPROVED') {
    return reject('REFERENCE_NOT_APPROVED');
  }
  if (!['source_linked_edit', 'image_to_video'].includes(request.operation)) {
    return reject('INVALID_OPERATION');
  }
  if (!Number.isInteger(request.request_budget) ||
      request.request_budget < 1 ||
      request.request_budget > maxBudget) {
    return reject('INVALID_REQUEST_BUDGET');
  }
  if (request.retry === true || request.failover === true ||
      request.automatic_retry === true || request.automatic_failover === true) {
    return reject('AUTOMATIC_RETRY_NOT_AUTHORIZED');
  }

  const candidate = registry.candidates &&
    registry.candidates[request.candidate_id];
  if (!candidate) return reject('REFERENCE_NOT_REGISTERED');
  if (candidate.character_id !== request.character_id) {
    return reject('REFERENCE_CHARACTER_MISMATCH');
  }
  if (candidate.status !== 'APPROVED' ||
      candidate.status !== request.reference_status) {
    return reject('REFERENCE_NOT_APPROVED');
  }
  if (candidate.sha256 !== request.reference_sha256) {
    return reject('REFERENCE_DIGEST_MISMATCH');
  }
  if (candidate.approval_record_id !== request.approval_record_id) {
    return reject('APPROVAL_RECORD_MISMATCH');
  }

  const approval = registry.approvals &&
    registry.approvals[request.approval_record_id];
  if (!approval ||
      approval.status !== 'APPROVED' ||
      approval.candidate_id !== request.candidate_id ||
      approval.character_id !== request.character_id ||
      approval.sha256 !== request.reference_sha256) {
    return reject('APPROVAL_RECORD_INVALID');
  }

  if (typeof request.source_lineage_id !== 'string' ||
      !request.source_lineage_id) {
    return reject('SOURCE_LINEAGE_MISSING');
  }
  const lineage = registry.lineage &&
    registry.lineage[request.source_lineage_id];
  if (!lineage ||
      lineage.character_id !== request.character_id ||
      lineage.parent_candidate_id !== request.candidate_id ||
      lineage.parent_sha256 !== request.reference_sha256) {
    return reject('SOURCE_LINEAGE_INVALID');
  }

  return {
    ok: true,
    code: 'PREFLIGHT_PASSED_GENERATION_NOT_AUTHORIZED',
    candidate_id: request.candidate_id,
    character_id: request.character_id,
    request_budget: request.request_budget
  };
}

module.exports = { validateCharacterReferenceRequest };
