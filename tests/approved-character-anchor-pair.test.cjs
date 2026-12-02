'use strict';

const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { verifyApprovedCharacterAnchorPair } = require('../diagnostics/approved-character-anchor-pair.cjs');

(async () => {
  const fixtures = {};
  for (const characterId of ['LUNA', 'LEO']) {
    const bytes = new TextEncoder().encode('private canonical ' + characterId + ' fixture');
    const digest = [...new Uint8Array(await webcrypto.subtle.digest('SHA-256', bytes))]
      .map(value => value.toString(16).padStart(2, '0')).join('');
    const candidateId = characterId + '-ANCHOR-001';
    const approvalId = characterId + '-APPROVAL-001';
    const lineageId = characterId + '-LINEAGE-001';
    fixtures[characterId] = {
      bytes, digest,
      candidate: {
        candidate_id: candidateId, character_id: characterId, status: 'APPROVED',
        sha256: digest, approval_record_id: approvalId, source_lineage_id: lineageId,
        asset_locator: 'characters/' + characterId + '/' + candidateId + '/' + digest + '.png'
      },
      approval: {
        approval_record_id: approvalId, status: 'APPROVED', character_id: characterId,
        candidate_id: candidateId, sha256: digest, approved_by: 'offline-test',
        approved_at: '2026-12-01T00:00:00.000Z'
      },
      lineage: {
        lineage_id: lineageId, character_id: characterId, candidate_id: candidateId,
        operation: 'original_capture'
      }
    };
  }
  const registry = {
    schema_version: 1, revision: 1,
    candidates: ['LUNA', 'LEO'].map(id => fixtures[id].candidate),
    approvals: ['LUNA', 'LEO'].map(id => fixtures[id].approval),
    lineage: ['LUNA', 'LEO'].map(id => fixtures[id].lineage)
  };
  const config = Object.fromEntries(['LUNA', 'LEO'].map(id => [id, {
    candidate_id: fixtures[id].candidate.candidate_id,
    reference_sha256: fixtures[id].digest,
    approval_record_id: fixtures[id].approval.approval_record_id,
    source_lineage_id: fixtures[id].lineage.lineage_id
  }]));
  const resolveAsset = async locator => {
    const fixture = Object.values(fixtures).find(item => item.candidate.asset_locator === locator);
    return fixture ? fixture.bytes : null;
  };
  const deps = { resolveAsset, crypto: webcrypto };

  const pass = await verifyApprovedCharacterAnchorPair(registry, config, deps);
  assert.equal(pass.ok, true);
  assert.equal(pass.anchors.LUNA.ok, true);
  assert.equal(pass.anchors.LEO.ok, true);
  assert.equal(pass.faceIdentityVerified, false, 'Byte integrity must not be represented as face recognition');
  assert.equal(pass.generationAuthorized, false);

  const tamperedLeo = await verifyApprovedCharacterAnchorPair(registry, config, {
    ...deps, resolveAsset: async locator => locator.includes('/LEO/') ? new TextEncoder().encode('tampered') : resolveAsset(locator)
  });
  assert.equal(tamperedLeo.ok, false);
  assert.equal(tamperedLeo.anchors.LUNA.ok, true);
  assert.equal(tamperedLeo.anchors.LEO.ok, false);
  assert.equal(tamperedLeo.generationAuthorized, false);

  const missingLeo = structuredClone(registry);
  missingLeo.approvals = missingLeo.approvals.filter(item => item.character_id !== 'LEO');
  const missing = await verifyApprovedCharacterAnchorPair(missingLeo, config, deps);
  assert.equal(missing.ok, false);
  assert.equal(missing.anchors.LEO.ok, false);

  const revokedLuna = structuredClone(registry);
  revokedLuna.approvals[0].status = 'REVOKED';
  revokedLuna.approvals[0].revoked_at = '2026-12-02T00:00:00.000Z';
  const revoked = await verifyApprovedCharacterAnchorPair(revokedLuna, config, deps);
  assert.equal(revoked.ok, false);
  assert.equal(revoked.anchors.LUNA.ok, false);

  assert.equal((await verifyApprovedCharacterAnchorPair(registry, {
    LUNA: config.LUNA
  }, deps)).code, 'ANCHOR_CONFIG_MUST_DEFINE_EXACTLY_LUNA_AND_LEO');
  assert.equal((await verifyApprovedCharacterAnchorPair(registry, {
    LUNA: config.LUNA, LEO: { ...config.LEO, candidate_id: config.LUNA.candidate_id }
  }, deps)).code, 'ANCHOR_CANDIDATE_IDS_MUST_BE_DISTINCT');
  assert.equal((await verifyApprovedCharacterAnchorPair(registry, config, {
    crypto: webcrypto
  })).ok, false);

  console.log('PASS: dual-anchor provenance and exact-byte integrity are independently enforced.');
  console.log('PASS: tampering, missing/revoked approval, duplicate identity, and missing storage fail closed.');
  console.log('NOTE: face recognition and generation authorization remain explicitly false.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
