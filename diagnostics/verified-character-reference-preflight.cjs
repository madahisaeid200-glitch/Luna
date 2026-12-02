'use strict';

const { validateCharacterReferenceRegistry } = require('./character-reference-registry.cjs');
const { verifyCharacterReferenceAsset } = require('./character-reference-asset-verifier.cjs');
const { createPrivateR2ReferenceResolver } = require('./private-r2-reference-resolver.cjs');

const OPERATIONS = new Set(['source_linked_edit', 'image_to_video']);
const SHA256 = /^[a-f0-9]{64}$/;

function deny(code, extra = {}) {
  return { ok: false, code, referenceVerified: false, generationAuthorized: false, ...extra };
}

/**
 * Compose registry evidence and exact private-object byte verification.
 * This is a preflight only: it never claims a budget, invokes a provider,
 * or authorizes generation. Storage and crypto are injected for offline tests.
 */
async function verifyApprovedCharacterReference(request, registry, dependencies = {}) {
  if (!request || typeof request !== 'object' || Array.isArray(request)) return deny('INVALID_REQUEST');
  const registryCheck = validateCharacterReferenceRegistry(registry);
  if (!registryCheck.ok) return deny('CHARACTER_REFERENCE_REGISTRY_' + registryCheck.code);

  const required = ['character_id', 'candidate_id', 'reference_sha256', 'approval_record_id', 'source_lineage_id', 'operation'];
  for (const key of required) {
    if (typeof request[key] !== 'string' || !request[key].trim()) return deny('MISSING_' + key.toUpperCase());
  }
  if (!['LUNA', 'LEO'].includes(request.character_id)) return deny('INVALID_CHARACTER');
  if (!SHA256.test(request.reference_sha256)) return deny('INVALID_REFERENCE_DIGEST');
  if (!OPERATIONS.has(request.operation)) return deny('INVALID_OPERATION');

  const candidates = registry.candidates.filter(item => item.candidate_id === request.candidate_id);
  if (candidates.length !== 1) return deny(candidates.length ? 'DUPLICATE_CANDIDATE_ID' : 'CANDIDATE_NOT_FOUND');
  const candidate = candidates[0];
  if (candidate.character_id !== request.character_id || candidate.status !== 'APPROVED' ||
      candidate.sha256 !== request.reference_sha256 ||
      candidate.approval_record_id !== request.approval_record_id ||
      candidate.source_lineage_id !== request.source_lineage_id) {
    return deny('CANDIDATE_EVIDENCE_MISMATCH');
  }

  const approvals = registry.approvals.filter(item => item.approval_record_id === request.approval_record_id);
  if (approvals.length !== 1 || approvals[0].status !== 'APPROVED') return deny('APPROVAL_NOT_ACTIVE');
  if (typeof approvals[0].approved_by !== 'string' || !approvals[0].approved_by.trim() ||
      typeof approvals[0].approved_at !== 'string' || Number.isNaN(Date.parse(approvals[0].approved_at))) {
    return deny('APPROVAL_METADATA_INVALID');
  }
  if (registry.approvals.some(item => item.status === 'REVOKED' &&
      item.character_id === request.character_id &&
      item.candidate_id === request.candidate_id &&
      item.sha256 === request.reference_sha256)) {
    return deny('APPROVAL_REVOKED');
  }

  const expectedLocator = 'characters/' + request.character_id + '/' +
    request.candidate_id + '/' + request.reference_sha256 + '.';
  if (typeof candidate.asset_locator !== 'string' ||
      !candidate.asset_locator.startsWith(expectedLocator) ||
      !/\.(png|jpe?g|webp)$/i.test(candidate.asset_locator)) {
    return deny('PRIVATE_ASSET_LOCATOR_MISMATCH');
  }

  const lineages = registry.lineage.filter(item => item.lineage_id === request.source_lineage_id);
  if (lineages.length !== 1 || lineages[0].character_id !== request.character_id ||
      lineages[0].candidate_id !== request.candidate_id ||
      !['original_capture', 'source_linked_edit'].includes(lineages[0].operation)) {
    return deny('SOURCE_LINEAGE_MISMATCH');
  }
  const lineage = lineages[0];
  if (lineage.operation === 'source_linked_edit') {
    const parents = registry.candidates.filter(item =>
      item && item.candidate_id === lineage.parent_candidate_id);
    if (typeof lineage.parent_candidate_id !== 'string' ||
        !lineage.parent_candidate_id.trim() ||
        !SHA256.test(lineage.parent_sha256 || '') ||
        lineage.parent_candidate_id === request.candidate_id ||
        parents.length !== 1 || parents[0].character_id !== request.character_id ||
        parents[0].sha256 !== lineage.parent_sha256) {
      return deny('SOURCE_LINEAGE_PARENT_MISMATCH');
    }
  } else if ((lineage.parent_candidate_id !== null && lineage.parent_candidate_id !== undefined) ||
      (lineage.parent_sha256 !== null && lineage.parent_sha256 !== undefined)) {
    return deny('ORIGINAL_CAPTURE_MUST_NOT_HAVE_PARENT');
  }

  let resolveAsset = dependencies.resolveAsset;
  if (typeof resolveAsset !== 'function' && dependencies.bucket) {
    try { resolveAsset = createPrivateR2ReferenceResolver(dependencies.bucket); }
    catch { return deny('PRIVATE_R2_BINDING_INVALID'); }
  }
  const integrity = await verifyCharacterReferenceAsset(
    { candidate },
    { resolveAsset, crypto: dependencies.crypto, maxBytes: dependencies.maxBytes }
  );
  if (!integrity.ok) return deny(integrity.code, { candidate_id: candidate.candidate_id });

  return {
    ok: true,
    code: 'APPROVED_REFERENCE_BYTES_VERIFIED_GENERATION_NOT_AUTHORIZED',
    referenceVerified: true,
    generationAuthorized: false,
    candidate_id: candidate.candidate_id,
    character_id: candidate.character_id,
    sha256: integrity.sha256,
    byteLength: integrity.byteLength,
    operation: request.operation
  };
}

module.exports = { verifyApprovedCharacterReference };
