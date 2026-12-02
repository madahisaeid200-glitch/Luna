'use strict';

const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { verifyApprovedCharacterReference } = require('../diagnostics/verified-character-reference-preflight.cjs');

(async () => {
  const bytes = new TextEncoder().encode('approved source-linked LUNA fixture');
  const digest = [...new Uint8Array(await webcrypto.subtle.digest('SHA-256', bytes))]
    .map(value => value.toString(16).padStart(2, '0')).join('');
  const candidate = {
    candidate_id: 'LUNA-VERIFIED-TEST-001', character_id: 'LUNA', status: 'APPROVED',
    sha256: digest, approval_record_id: 'APPROVAL-001',
    source_lineage_id: 'LINEAGE-001',
    asset_locator: 'characters/LUNA/LUNA-VERIFIED-TEST-001/' + digest + '.png'
  };
  const parentDigest = 'a'.repeat(64);
  const parentCandidate = {
    candidate_id: 'LUNA-SOURCE-001', character_id: 'LUNA', status: 'EXPERIMENTAL',
    sha256: parentDigest, approval_record_id: null, source_lineage_id: null
  };
  const registry = {
    schema_version: 1, revision: 1, candidates: [candidate, parentCandidate],
    approvals: [{
      approval_record_id: 'APPROVAL-001', status: 'APPROVED', character_id: 'LUNA',
      candidate_id: candidate.candidate_id, sha256: digest,
      approved_by: 'offline-test', approved_at: '2026-12-01T00:00:00.000Z'
    }],
    lineage: [{
      lineage_id: 'LINEAGE-001', character_id: 'LUNA',
      candidate_id: candidate.candidate_id, operation: 'source_linked_edit',
      parent_candidate_id: parentCandidate.candidate_id, parent_sha256: parentDigest
    }]
  };
  const request = {
    character_id: 'LUNA', candidate_id: candidate.candidate_id,
    reference_sha256: digest, approval_record_id: 'APPROVAL-001',
    source_lineage_id: 'LINEAGE-001', operation: 'source_linked_edit'
  };
  const resolveAsset = async locator => {
    assert.equal(locator, candidate.asset_locator);
    return bytes;
  };

  const valid = await verifyApprovedCharacterReference(request, registry, { resolveAsset, crypto: webcrypto });
  assert.equal(valid.ok, true);
  assert.equal(valid.referenceVerified, true);
  assert.equal(valid.generationAuthorized, false);

  const mismatch = await verifyApprovedCharacterReference(
    request, registry, { resolveAsset: async () => new TextEncoder().encode('tampered'), crypto: webcrypto }
  );
  assert.equal(mismatch.code, 'REFERENCE_DIGEST_MISMATCH');
  assert.equal(mismatch.generationAuthorized, false);

  const revoked = structuredClone(registry);
  revoked.approvals[0].status = 'REVOKED';
  revoked.approvals[0].revoked_at = '2026-12-02T00:00:00.000Z';
  assert.equal((await verifyApprovedCharacterReference(request, revoked, { resolveAsset, crypto: webcrypto })).ok, false);
  const separatelyRevoked = structuredClone(registry);
  separatelyRevoked.approvals.push({
    approval_record_id: 'REVOCATION-001', status: 'REVOKED', character_id: 'LUNA',
    candidate_id: candidate.candidate_id, sha256: digest,
    approved_by: 'offline-test', approved_at: '2026-12-01T00:00:00.000Z',
    revoked_at: '2026-12-02T00:00:00.000Z'
  });
  assert.equal((await verifyApprovedCharacterReference(request, separatelyRevoked,
    { resolveAsset, crypto: webcrypto })).code, 'APPROVAL_REVOKED');

  const wrongLocator = structuredClone(registry);
  wrongLocator.candidates[0].asset_locator = candidate.asset_locator.replace('/LUNA/', '/LEO/');
  assert.equal((await verifyApprovedCharacterReference(request, wrongLocator,
    { resolveAsset, crypto: webcrypto })).code, 'PRIVATE_ASSET_LOCATOR_MISMATCH');

  assert.equal((await verifyApprovedCharacterReference(request, registry, { crypto: webcrypto })).code,
    'PRIVATE_ASSET_RESOLVER_UNAVAILABLE');
  assert.equal((await verifyApprovedCharacterReference({ ...request, operation: 'text_to_image' }, registry,
    { resolveAsset, crypto: webcrypto })).code, 'INVALID_OPERATION');

  console.log('Composed approved-reference preflight: PASS (registry + approval + lineage + exact byte digest).');
  console.log('Generation remains unauthorized; no bucket, network, budget claim, or provider was accessed.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
