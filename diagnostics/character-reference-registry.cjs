'use strict';

const SHA256 = /^[a-f0-9]{64}$/;
const STATUSES = new Set(['EXPERIMENTAL', 'APPROVED', 'REJECTED', 'SUPERSEDED', 'REVOKED']);

function invalid(code, details = {}) {
  return { ok: false, code, ...details };
}

/**
 * Validate the serialized registry before any request-level preflight.
 * Input is explicit data supplied by the caller; this module performs no I/O.
 * A structurally valid registry never authorizes generation by itself.
 */
function validateCharacterReferenceRegistry(registry) {
  if (!registry || typeof registry !== 'object' || Array.isArray(registry)) {
    return invalid('INVALID_REGISTRY');
  }
  if (registry.schema_version !== 1 ||
      !Number.isInteger(registry.revision) || registry.revision < 1 ||
      !Array.isArray(registry.candidates) ||
      !Array.isArray(registry.approvals) ||
      !Array.isArray(registry.lineage)) {
    return invalid('INVALID_REGISTRY_ENVELOPE');
  }

  const ids = new Set();
  for (const candidate of registry.candidates) {
    if (!candidate || typeof candidate !== 'object' ||
        !['LUNA', 'LEO'].includes(candidate.character_id) ||
        typeof candidate.candidate_id !== 'string' || !candidate.candidate_id.trim()) {
      return invalid('INVALID_CANDIDATE');
    }
    if (ids.has(candidate.candidate_id)) {
      return invalid('DUPLICATE_CANDIDATE_ID', { candidate_id: candidate.candidate_id });
    }
    ids.add(candidate.candidate_id);
    if (!STATUSES.has(candidate.status)) {
      return invalid('INVALID_CANDIDATE_STATUS', { candidate_id: candidate.candidate_id });
    }
    if (candidate.sha256 !== null && candidate.sha256 !== undefined &&
        (typeof candidate.sha256 !== 'string' || !SHA256.test(candidate.sha256))) {
      return invalid('INVALID_CANDIDATE_DIGEST', { candidate_id: candidate.candidate_id });
    }
    if (candidate.status === 'APPROVED' &&
        (typeof candidate.sha256 !== 'string' ||
         typeof candidate.approval_record_id !== 'string' ||
         !candidate.approval_record_id.trim())) {
      return invalid('APPROVED_CANDIDATE_MISSING_EVIDENCE', { candidate_id: candidate.candidate_id });
    }
  }

  const approvalIds = new Set();
  for (const approval of registry.approvals) {
    if (!approval || typeof approval !== 'object' ||
        typeof approval.approval_record_id !== 'string' ||
        !approval.approval_record_id.trim()) {
      return invalid('INVALID_APPROVAL_RECORD');
    }
    if (approvalIds.has(approval.approval_record_id)) {
      return invalid('DUPLICATE_APPROVAL_RECORD_ID', { approval_record_id: approval.approval_record_id });
    }
    approvalIds.add(approval.approval_record_id);
    if (!['APPROVED', 'REVOKED'].includes(approval.status) ||
        !['LUNA', 'LEO'].includes(approval.character_id) ||
        typeof approval.candidate_id !== 'string' ||
        typeof approval.sha256 !== 'string' || !SHA256.test(approval.sha256) ||
        typeof approval.approved_by !== 'string' ||
        typeof approval.approved_at !== 'string' ||
        Number.isNaN(Date.parse(approval.approved_at))) {
      return invalid('MALFORMED_APPROVAL_RECORD', { approval_record_id: approval.approval_record_id });
    }
    if (approval.status === 'REVOKED' &&
        (typeof approval.revoked_at !== 'string' || Number.isNaN(Date.parse(approval.revoked_at)))) {
      return invalid('REVOKED_APPROVAL_MISSING_REVOCATION_TIME', { approval_record_id: approval.approval_record_id });
    }
  }

  const lineageIds = new Set();
  for (const item of registry.lineage) {
    if (!item || typeof item !== 'object' ||
        typeof item.lineage_id !== 'string' || !item.lineage_id.trim()) {
      return invalid('INVALID_LINEAGE_RECORD');
    }
    if (lineageIds.has(item.lineage_id)) {
      return invalid('DUPLICATE_LINEAGE_ID', { lineage_id: item.lineage_id });
    }
    lineageIds.add(item.lineage_id);
    if (!['LUNA', 'LEO'].includes(item.character_id) ||
        typeof item.candidate_id !== 'string' ||
        typeof item.operation !== 'string' ||
        !['source_linked_edit', 'original_capture'].includes(item.operation)) {
      return invalid('MALFORMED_LINEAGE_RECORD', { lineage_id: item.lineage_id });
    }
    if (item.operation === 'source_linked_edit') {
      if (typeof item.parent_candidate_id !== 'string' || !item.parent_candidate_id.trim() ||
          typeof item.parent_sha256 !== 'string' || !SHA256.test(item.parent_sha256) ||
          item.parent_candidate_id === item.candidate_id) {
        return invalid('SOURCE_LINKED_LINEAGE_PARENT_REQUIRED', { lineage_id: item.lineage_id });
      }
      const parents = registry.candidates.filter(candidate =>
        candidate && candidate.candidate_id === item.parent_candidate_id);
      if (parents.length !== 1 || parents[0].character_id !== item.character_id ||
          parents[0].sha256 !== item.parent_sha256) {
        return invalid('SOURCE_LINKED_LINEAGE_PARENT_MISMATCH', { lineage_id: item.lineage_id });
      }
    } else if ((item.parent_candidate_id !== null && item.parent_candidate_id !== undefined) ||
        (item.parent_sha256 !== null && item.parent_sha256 !== undefined)) {
      return invalid('ORIGINAL_CAPTURE_MUST_NOT_HAVE_PARENT', { lineage_id: item.lineage_id });
    }
  }

  for (const candidate of registry.candidates) {
    if (candidate.status !== 'APPROVED') continue;
    const approval = registry.approvals.find(x =>
      x.approval_record_id === candidate.approval_record_id);
    if (!approval || approval.status !== 'APPROVED' ||
        approval.character_id !== candidate.character_id ||
        approval.candidate_id !== candidate.candidate_id ||
        approval.sha256 !== candidate.sha256) {
      return invalid('APPROVED_CANDIDATE_APPROVAL_MISMATCH', {
        candidate_id: candidate.candidate_id
      });
    }
    const lineage = registry.lineage.find(x =>
      x.lineage_id === candidate.source_lineage_id);
    if (!lineage || lineage.character_id !== candidate.character_id ||
        lineage.candidate_id !== candidate.candidate_id) {
      return invalid('APPROVED_CANDIDATE_LINEAGE_MISMATCH', {
        candidate_id: candidate.candidate_id
      });
    }
  }

  return {
    ok: true,
    code: 'REGISTRY_VALID_GENERATION_NOT_AUTHORIZED',
    revision: registry.revision,
    candidateCount: registry.candidates.length,
    approvalCount: registry.approvals.length,
    lineageCount: registry.lineage.length
  };
}

module.exports = { validateCharacterReferenceRegistry };
