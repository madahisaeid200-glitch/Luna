const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');\nconst { webcrypto } = require('node:crypto');

const source = fs.readFileSync('worker.js', 'utf8');
const sandbox = {
  module: { exports: {} },
  TextEncoder,\n  crypto: webcrypto,
  Response,
  AbortSignal,
  URL,
  URLSearchParams,
  FormData,
  Blob,
  Uint8Array,
  atob: global.atob,
  fetch: async () => { throw new Error('Provider/network call must not occur in registry-gate tests'); }
};
vm.runInNewContext(source.replace('export default {', 'module.exports = {'), sandbox);
const worker = sandbox.module.exports.default || sandbox.module.exports;

const digest = 'a'.repeat(64);
const baseRegistry = {
  schema_version: 1,
  revision: 1,
  candidates: [{
    character_id: 'LUNA', candidate_id: 'LUNA-TEST-001',
    sha256: digest, status: 'APPROVED',
    approval_record_id: 'APPROVAL-001', source_lineage_id: 'LINEAGE-001'
  }],
  approvals: [{
    approval_record_id: 'APPROVAL-001', status: 'APPROVED',
    character_id: 'LUNA', candidate_id: 'LUNA-TEST-001',
    sha256: digest, approved_by: 'explicit-test-approval',
    approved_at: '2026-11-30T00:00:00Z'
  }],
  lineage: [{
    lineage_id: 'LINEAGE-001', character_id: 'LUNA',
    candidate_id: 'LUNA-TEST-001', operation: 'original_capture'
  }]
};

async function invoke(registry, body, configured = true, assetConfigured = true) {
  const request = {
    method: 'POST',
    headers: { get(name) {
      return name === 'Origin' ? 'https://madahisaeid200-glitch.github.io'
        : name === 'Authorization' ? 'Bearer test-token'
        : name === 'Content-Type' ? 'application/json' : null;
    }},
    json: async () => testBody
  };
  const env = {
    LUNA_ACCESS_TOKEN: 'test-token',
    ...(configured ? { LUNA_CHARACTER_REFERENCE_REGISTRY: {
      get: async key => { assert.equal(key, 'registry:v1'); return testRegistry; }
    }} : {})
  };
  const response = await worker.fetch(request, env);
  return { status: response.status, body: await response.json() };
}
const metadata = {
  mode: 'image', characterId: 'LUNA', candidateId: 'LUNA-TEST-001',
  referenceSha256: digest, approvalRecordId: 'APPROVAL-001',
  sourceLineageId: 'LINEAGE-001', reference_status: 'APPROVED'
};

(async () => {
  let result = await invoke(null, metadata, false);
  assert.equal(result.status, 423);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_REGISTRY_NOT_CONFIGURED');
  assert.equal(result.body.generationStarted, false);

  result = await invoke('{broken', metadata);
  assert.equal(result.status, 423);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_REGISTRY_UNREADABLE');

  const emptyPreviewRegistry = {
    schema_version: 1, revision: 1,
    candidates: [], approvals: [], lineage: []
  };
  result = await invoke(emptyPreviewRegistry, metadata);
  assert.equal(result.status, 423);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_NOT_FOUND');
  assert.equal(result.body.registryConfigured, true);
  assert.equal(result.body.referenceVerified, false);
  assert.equal(result.body.generationStarted, false);

  result = await invoke(baseRegistry, metadata);
  assert.equal(result.status, 423);
  assert.equal(result.body.code, 'GENERATION_BUDGET_AUTHORIZATION_REQUIRED');
  assert.equal(result.body.referenceVerified, true);\n  assert.equal(result.body.assetVerified, true);
  assert.equal(result.body.generationStarted, false);

  result = await invoke(baseRegistry, metadata, true, false);\n  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_BINDING_NOT_CONFIGURED');\n\n  const mismatched = { ...metadata, referenceSha256: 'b'.repeat(64) };
  result = await invoke(baseRegistry, mismatched);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_NOT_APPROVED_OR_MISMATCHED');

  const revoked = structuredClone(baseRegistry);
  revoked.approvals.push({
    ...revoked.approvals[0], approval_record_id: 'REVOCATION-001',
    status: 'REVOKED', approved_at: '2026-11-30T00:00:00Z'
  });
  result = await invoke(revoked, metadata);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_APPROVAL_REVOKED');

  const brokenLineage = structuredClone(baseRegistry);
  brokenLineage.lineage[0].candidate_id = 'OTHER';
  result = await invoke(brokenLineage, metadata);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_LINEAGE_INVALID');

  const duplicate = structuredClone(baseRegistry);
  duplicate.candidates.push({ ...duplicate.candidates[0] });
  result = await invoke(duplicate, metadata);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_DUPLICATE_ID');

  for (const mode of ['image', 'image_edit', 'video']) {
    result = await invoke(baseRegistry, { ...metadata, mode });
    assert.equal(result.status, 423);
    assert.equal(result.body.code, 'GENERATION_BUDGET_AUTHORIZATION_REQUIRED');
    assert.equal(result.body.generationStarted, false);
  }

  console.log('Worker server-side registry and private R2 byte verification: all runtime assertions passed.');
  console.log('No provider/network calls; even verified references remain budget-locked.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
