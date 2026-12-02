const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validateCharacterReferenceRegistry } =
  require('../diagnostics/character-reference-registry.cjs');

const example = JSON.parse(fs.readFileSync(
  path.join(__dirname, '../diagnostics/character-reference-registry.example.json'),
  'utf8'
));
const valid = validateCharacterReferenceRegistry(example);
assert.equal(valid.ok, true, valid.code);
assert.equal(valid.code, 'REGISTRY_VALID_GENERATION_NOT_AUTHORIZED');
assert.equal(valid.candidateCount, 6);
assert.equal(valid.approvalCount, 0);
assert.equal(valid.lineageCount, 0);

const luna002 = example.candidates.find(x => x.candidate_id === 'LUNA-CAND-20261130-002');
assert.equal(luna002.character_id, 'LUNA');
assert.equal(luna002.status, 'EXPERIMENTAL');
assert.equal(luna002.sha256,
  '4cd20bb6ba5d0ffc0ef51348ef11a3ec38cbf697faec079a46000b0a23ac134d');

const leo003 = example.candidates.find(x => x.candidate_id === 'LEO-CAND-ARCH-003');
assert.equal(leo003.character_id, 'LEO');
assert.equal(leo003.status, 'EXPERIMENTAL');
assert.equal(leo003.sha256,
  '54e4e73ca2c955d4ba583d30d77dc5e2759216715fb5bcd76e3aaba2887321cf');
assert.equal(leo003.approval_record_id, null);
assert.equal(leo003.source_lineage_id, null);
assert.ok(example.candidates.every(x => x.status !== 'APPROVED'));

function expectFailure(mutator, code) {
  const candidate = structuredClone(example);
  mutator(candidate);
  const result = validateCharacterReferenceRegistry(candidate);
  assert.equal(result.ok, false);
  assert.equal(result.code, code, 'Expected ' + code + ', got ' + result.code);
}
expectFailure(x => x.candidates.push({ ...x.candidates[0] }), 'DUPLICATE_CANDIDATE_ID');
expectFailure(x => { x.candidates[0].sha256 = 'not-a-sha'; }, 'INVALID_CANDIDATE_DIGEST');
expectFailure(x => { x.schema_version = 2; }, 'INVALID_REGISTRY_ENVELOPE');
expectFailure(x => { x.approvals.push({ approval_record_id: 'A1' }); }, 'MALFORMED_APPROVAL_RECORD');
expectFailure(x => {
  x.candidates[0].status = 'APPROVED';
  x.candidates[0].approval_record_id = 'A1';
  x.candidates[0].source_lineage_id = 'L1';
}, 'APPROVED_CANDIDATE_APPROVAL_MISMATCH');
expectFailure(x => {
  x.approvals.push({
    approval_record_id: 'A1', status: 'REVOKED',
    character_id: 'LUNA', candidate_id: x.candidates[0].candidate_id,
    sha256: x.candidates[0].sha256, approved_by: 'user',
    approved_at: '2026-11-30T00:00:00Z'
  });
}, 'REVOKED_APPROVAL_MISSING_REVOCATION_TIME');
expectFailure(x => {
  x.lineage.push({
    lineage_id: 'L1', character_id: 'LUNA',
    candidate_id: x.candidates[0].candidate_id, operation: 'source_linked_edit',
    parent_sha256: 'a'.repeat(64)
  });
}, 'SOURCE_LINKED_LINEAGE_PARENT_REQUIRED');
expectFailure(x => {
  x.candidates.push({
    character_id: 'LUNA', candidate_id: 'LUNA-CHILD', sha256: 'b'.repeat(64),
    status: 'EXPERIMENTAL'
  });
  x.lineage.push({
    lineage_id: 'L1', character_id: 'LUNA', candidate_id: 'LUNA-CHILD',
    operation: 'source_linked_edit', parent_candidate_id: 'MISSING-PARENT',
    parent_sha256: 'a'.repeat(64)
  });
}, 'SOURCE_LINKED_LINEAGE_PARENT_MISMATCH');
expectFailure(x => {
  x.lineage.push({
    lineage_id: 'L1', character_id: 'LUNA',
    candidate_id: x.candidates[0].candidate_id, operation: 'original_capture',
    parent_candidate_id: 'SOME-PARENT', parent_sha256: 'a'.repeat(64)
  });
}, 'ORIGINAL_CAPTURE_MUST_NOT_HAVE_PARENT');

console.log('LUNA/LEO reference registry schema: all assertions passed.');
console.log('Both selected baselines remain EXPERIMENTAL; no approvals, no lineage, no generation authority.');
