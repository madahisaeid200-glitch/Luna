const assert = require('node:assert/strict');
const { validateCharacterReferenceRequest } =
  require('../diagnostics/character-reference-preflight.cjs');

const digest = 'a'.repeat(64);
const approvedRegistry = {
  candidates: {
    'LUNA-CAND-TEST-APPROVED': {
      character_id: 'LUNA',
      status: 'APPROVED',
      sha256: digest,
      approval_record_id: 'APPROVAL-LUNA-001'
    }
  },
  approvals: {
    'APPROVAL-LUNA-001': {
      status: 'APPROVED',
      candidate_id: 'LUNA-CAND-TEST-APPROVED',
      character_id: 'LUNA',
      sha256: digest
    }
  },
  lineage: {
    'LINEAGE-LUNA-001': {
      character_id: 'LUNA',
      parent_candidate_id: 'LUNA-CAND-TEST-APPROVED',
      parent_sha256: digest
    }
  }
};
const validRequest = {
  character_id: 'LUNA',
  candidate_id: 'LUNA-CAND-TEST-APPROVED',
  reference_sha256: digest,
  reference_status: 'APPROVED',
  approval_record_id: 'APPROVAL-LUNA-001',
  operation: 'source_linked_edit',
  source_lineage_id: 'LINEAGE-LUNA-001',
  request_budget: 1
};
const check = (patch, expected, registry = approvedRegistry) => {
  const result = validateCharacterReferenceRequest(
    { ...validRequest, ...patch }, registry
  );
  assert.equal(result.ok, expected === 'PREFLIGHT_PASSED_GENERATION_NOT_AUTHORIZED',
    'Expected ' + expected + ', received ' + result.code);
  assert.equal(result.code, expected);
};

check({}, 'PREFLIGHT_PASSED_GENERATION_NOT_AUTHORIZED');
check({ reference_status: 'EXPERIMENTAL' }, 'REFERENCE_NOT_APPROVED');
check({ reference_sha256: 'b'.repeat(64) }, 'REFERENCE_DIGEST_MISMATCH');
check({ approval_record_id: 'APPROVAL-OTHER' }, 'APPROVAL_RECORD_MISMATCH');
check({ character_id: 'LEO' }, 'REFERENCE_CHARACTER_MISMATCH');
check({ source_lineage_id: '' }, 'SOURCE_LINEAGE_MISSING');
check({ request_budget: 0 }, 'INVALID_REQUEST_BUDGET');
check({ request_budget: 2 }, 'INVALID_REQUEST_BUDGET');
check({ retry: true }, 'AUTOMATIC_RETRY_NOT_AUTHORIZED');
check({ failover: true }, 'AUTOMATIC_RETRY_NOT_AUTHORIZED');
check({ operation: 'text_prompt_only' }, 'INVALID_OPERATION');

const provisionalRegistry = {
  candidates: {
    'LUNA-CAND-20261130-002': {
      character_id: 'LUNA',
      status: 'EXPERIMENTAL',
      sha256: digest,
      approval_record_id: null
    }
  },
  approvals: {},
  lineage: {}
};
const currentLuna = validateCharacterReferenceRequest({
  ...validRequest,
  candidate_id: 'LUNA-CAND-20261130-002',
  reference_status: 'EXPERIMENTAL',
  approval_record_id: 'PENDING',
  source_lineage_id: 'PENDING'
}, provisionalRegistry);
assert.equal(currentLuna.ok, false);
assert.equal(currentLuna.code, 'REFERENCE_NOT_APPROVED');

const noLeo = validateCharacterReferenceRequest({
  ...validRequest,
  character_id: 'LEO',
  candidate_id: 'LEO-CAND-MISSING'
}, provisionalRegistry);
assert.equal(noLeo.ok, false);
assert.equal(noLeo.code, 'REFERENCE_NOT_REGISTERED');

console.log('LUNA character-reference preflight: all assertions passed.');
console.log('Current provisional LUNA and unregistered LEO references: BLOCKED as expected.');
