const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto, createHash } = require('node:crypto');

const source = fs.readFileSync('worker.js', 'utf8');
const sandbox = {
  module: { exports: {} }, TextEncoder, crypto: webcrypto,
  Response, AbortSignal, URL, URLSearchParams, FormData, Blob,
  Uint8Array, ArrayBuffer, atob: global.atob,
  fetch: async () => { throw new Error('Provider/network call must not occur in registry-gate tests'); }
};
vm.runInNewContext(source.replace('export default {', 'module.exports = {'), sandbox);
const worker = sandbox.module.exports.default || sandbox.module.exports;

const bytes = new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==', 'base64'));
const digest = createHash('sha256').update(bytes).digest('hex');
const assetKey = `characters/LUNA/LUNA-TEST-001/${digest}.png`;
const baseRegistry = {
  schema_version: 1, revision: 1,
  candidates: [{
    character_id: 'LUNA', candidate_id: 'LUNA-TEST-001',
    sha256: digest, status: 'APPROVED', asset_key: assetKey,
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

async function invoke(registry, body, options = {}) {
  const { registryConfigured = true, assetConfigured = true, assetOverride = null, assetReadFails = false, assetMissing = false } = options;
  const request = {
    method: 'POST',
    headers: { get(name) {
      return name === 'Origin' ? 'https://madahisaeid200-glitch.github.io'
        : name === 'Authorization' ? 'Bearer test-token'
        : name === 'Content-Type' ? 'application/json' : null;
    }},
    json: async () => body
  };
  const asset = assetOverride || {
    size: bytes.byteLength,
    customMetadata: { sha256: digest },
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  };
  const env = {
    LUNA_ACCESS_TOKEN: 'test-token',
    ...(registryConfigured ? { LUNA_CHARACTER_REFERENCE_REGISTRY: {
      get: async key => { assert.equal(key, 'registry:v1'); return registry; }
    }} : {}),
    ...(assetConfigured ? { LUNA_REFERENCE_ASSETS: {
      get: async key => {
        assert.equal(key, assetKey);
        if (assetReadFails) throw new Error('Simulated private R2 read failure');
        return assetMissing ? null : asset;
      }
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
  let result = await invoke(null, metadata, { registryConfigured: false });
  assert.equal(result.status, 423);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_REGISTRY_NOT_CONFIGURED');
  assert.equal(result.body.generationStarted, false);

  result = await invoke('{broken', metadata);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_REGISTRY_UNREADABLE');

  const empty = { schema_version: 1, revision: 1, candidates: [], approvals: [], lineage: [] };
  result = await invoke(empty, metadata);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_NOT_FOUND');
  assert.equal(result.body.referenceVerified, false);

  result = await invoke(baseRegistry, metadata);
  assert.equal(result.status, 423);
  assert.equal(result.body.code, 'GENERATION_BUDGET_AUTHORIZATION_REQUIRED');
  assert.equal(result.body.referenceVerified, true);
  assert.equal(result.body.assetVerified, true);
  assert.equal(result.body.generationStarted, false);

  result = await invoke(baseRegistry, metadata, { assetConfigured: false });
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_BINDING_NOT_CONFIGURED');

  result = await invoke(baseRegistry, metadata, { assetReadFails: true });
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_READ_FAILED');

  result = await invoke(baseRegistry, metadata, { assetMissing: true });
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_NOT_FOUND');

  result = await invoke(baseRegistry, metadata, { assetOverride: {
    size: 0, customMetadata: { sha256: digest }, arrayBuffer: async () => bytes.buffer
  }});
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_METADATA_INVALID');

  result = await invoke(baseRegistry, metadata, { assetOverride: {
    size: 20 * 1024 * 1024 + 1, customMetadata: { sha256: digest }, arrayBuffer: async () => bytes.buffer
  }});
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_METADATA_INVALID');

  result = await invoke(baseRegistry, metadata, { assetOverride: {
    size: bytes.byteLength, customMetadata: { sha256: '0'.repeat(64) }, arrayBuffer: async () => bytes.buffer
  }});
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_METADATA_INVALID');

  result = await invoke(baseRegistry, metadata, { assetOverride: {
    size: bytes.byteLength, customMetadata: { sha256: digest },
    arrayBuffer: async () => { throw new Error('Simulated body read failure'); }
  }});
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_HASH_FAILED');

  const wrongLocator = structuredClone(baseRegistry);
  wrongLocator.candidates[0].asset_key = `characters/LUNA/LUNA-TEST-001/${digest}.jpg`;
  result = await invoke(wrongLocator, metadata);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_LOCATOR_MISMATCH');

  result = await invoke(baseRegistry, metadata, { assetOverride: {
    size: bytes.byteLength, customMetadata: { sha256: digest },
    arrayBuffer: async () => new TextEncoder().encode('tampered').buffer
  }});
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_SIZE_MISMATCH');

  const nonPng = new TextEncoder().encode('not a PNG asset');
  result = await invoke(baseRegistry, metadata, { assetOverride: {
    size: nonPng.byteLength, customMetadata: { sha256: digest },
    arrayBuffer: async () => nonPng.buffer
  }});
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_FORMAT_INVALID');

  const sameSizeTamper = new Uint8Array(bytes);
  sameSizeTamper[20] ^= 1;
  assert.equal(sameSizeTamper.byteLength, bytes.byteLength);
  result = await invoke(baseRegistry, metadata, { assetOverride: {
    size: bytes.byteLength, customMetadata: { sha256: digest },
    arrayBuffer: async () => sameSizeTamper.buffer.slice(sameSizeTamper.byteOffset, sameSizeTamper.byteOffset + sameSizeTamper.byteLength)
  }});
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_ASSET_HASH_MISMATCH');

  result = await invoke(baseRegistry, { ...metadata, referenceSha256: 'b'.repeat(64) });
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_NOT_APPROVED_OR_MISMATCHED');

  const revoked = structuredClone(baseRegistry);
  revoked.approvals.push({ ...revoked.approvals[0], approval_record_id: 'REVOCATION-001', status: 'REVOKED' });
  result = await invoke(revoked, metadata);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_APPROVAL_REVOKED');

  const brokenLineage = structuredClone(baseRegistry);
  brokenLineage.lineage[0].candidate_id = 'OTHER';
  result = await invoke(brokenLineage, metadata);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_LINEAGE_INVALID');

  const missingParentLineage = structuredClone(baseRegistry);
  missingParentLineage.lineage[0] = {
    lineage_id: 'LINEAGE-001', character_id: 'LUNA',
    candidate_id: 'LUNA-TEST-001', operation: 'source_linked_edit',
    parent_sha256: 'a'.repeat(64)
  };
  result = await invoke(missingParentLineage, metadata);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_LINEAGE_PARENT_INVALID');

  const mismatchedParentLineage = structuredClone(baseRegistry);
  mismatchedParentLineage.candidates.push({
    character_id: 'LEO', candidate_id: 'OTHER-CHARACTER-PARENT',
    sha256: 'a'.repeat(64), status: 'EXPERIMENTAL'
  });
  mismatchedParentLineage.lineage[0] = {
    lineage_id: 'LINEAGE-001', character_id: 'LUNA',
    candidate_id: 'LUNA-TEST-001', operation: 'source_linked_edit',
    parent_candidate_id: 'OTHER-CHARACTER-PARENT', parent_sha256: 'a'.repeat(64)
  };
  result = await invoke(mismatchedParentLineage, metadata);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_LINEAGE_PARENT_INVALID');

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

  console.log('Worker registry + private R2 byte verification: PASS.');
  console.log('No provider/network calls; generation remains budget-locked.');
})().catch(error => { console.error(error); process.exitCode = 1; });
