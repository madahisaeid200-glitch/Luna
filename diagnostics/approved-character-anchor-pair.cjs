'use strict';

const { verifyApprovedCharacterReference } = require('./verified-character-reference-preflight.cjs');

const SHA256 = /^[a-f0-9]{64}$/;
const REQUIRED_CHARACTERS = ['LUNA', 'LEO'];

/**
 * Resolve and verify the two canonical character anchors from trusted server
 * configuration. No browser-supplied candidate IDs, hashes, approvals, or
 * asset locators are accepted. This verifies provenance and bytes only; it
 * does not perform face recognition or authorize generation.
 */
async function verifyApprovedCharacterAnchorPair(registry, anchorConfig, dependencies = {}) {
  if (!anchorConfig || typeof anchorConfig !== 'object' || Array.isArray(anchorConfig)) {
    return denyPair('ANCHOR_CONFIG_MISSING');
  }

  const keys = Object.keys(anchorConfig).sort();
  if (keys.length !== 2 || keys[0] !== 'LEO' || keys[1] !== 'LUNA') {
    return denyPair('ANCHOR_CONFIG_MUST_DEFINE_EXACTLY_LUNA_AND_LEO');
  }

  const entries = {};
  const candidateIds = new Set();
  for (const characterId of REQUIRED_CHARACTERS) {
    const anchor = anchorConfig[characterId];
    if (!anchor || typeof anchor !== 'object' || Array.isArray(anchor) ||
        typeof anchor.candidate_id !== 'string' || !anchor.candidate_id.trim() ||
        typeof anchor.reference_sha256 !== 'string' || !SHA256.test(anchor.reference_sha256) ||
        typeof anchor.approval_record_id !== 'string' || !anchor.approval_record_id.trim() ||
        typeof anchor.source_lineage_id !== 'string' || !anchor.source_lineage_id.trim()) {
      return denyPair('ANCHOR_CONFIG_INVALID', { characterId });
    }
    if (candidateIds.has(anchor.candidate_id)) {
      return denyPair('ANCHOR_CANDIDATE_IDS_MUST_BE_DISTINCT', { characterId });
    }
    candidateIds.add(anchor.candidate_id);
    entries[characterId] = anchor;
  }

  const results = await Promise.all(REQUIRED_CHARACTERS.map(async characterId => {
    const anchor = entries[characterId];
    try {
      const result = await verifyApprovedCharacterReference({
        character_id: characterId,
        candidate_id: anchor.candidate_id,
        reference_sha256: anchor.reference_sha256,
        approval_record_id: anchor.approval_record_id,
        source_lineage_id: anchor.source_lineage_id,
        operation: 'image_to_video'
      }, registry, dependencies);
      return { characterId, ok: result.ok === true, code: result.code,
        candidate_id: result.candidate_id || anchor.candidate_id,
        sha256: result.sha256 || null,
        byteLength: result.byteLength || null };
    } catch {
      return { characterId, ok: false, code: 'ANCHOR_VERIFICATION_FAILED',
        candidate_id: anchor.candidate_id, sha256: null, byteLength: null };
    }
  }));

  const byCharacter = Object.fromEntries(results.map(result => [result.characterId, result]));
  const ok = REQUIRED_CHARACTERS.every(characterId => byCharacter[characterId].ok);
  return {
    ok,
    code: ok ? 'BOTH_APPROVED_CHARACTER_ANCHORS_BYTES_VERIFIED' : 'ONE_OR_MORE_CHARACTER_ANCHORS_FAILED',
    anchors: byCharacter,
    generationAuthorized: false,
    faceIdentityVerified: false
  };
}

function denyPair(code, extra = {}) {
  return {
    ok: false, code, anchors: null,
    generationAuthorized: false, faceIdentityVerified: false, ...extra
  };
}

module.exports = { verifyApprovedCharacterAnchorPair };
