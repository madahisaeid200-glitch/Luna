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
assert.equal(valid.candidateCount, 5);
assert.equal(valid.approvalCount, 0);
assert.equal(valid.lineageCount, 0);
assert.ok(example.candidates.every(x => x.character_id === 'LUNA'));
assert.ok(example.candidates.every(x => x.status !== 'APPROVED'));
assert.equal(example.candidates.find(x => x.candidate_id === 'LUNA-CAND-20261130-002').sha256,
  '4cd20bb6ba5d0ffc0ef51348ef11a3ec38cbf697faec079a46000b0a23ac134d');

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

console.log('LUNA reference registry schema: all assertions passed.');
console.log('All known candidates remain non-approved; no LEO record; no generation authority.');
