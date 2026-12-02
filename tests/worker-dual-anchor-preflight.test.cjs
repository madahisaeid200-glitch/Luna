'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const { webcrypto, createHash } = require('node:crypto');

const source = require('node:fs').readFileSync('worker.js', 'utf8');
let providerCalls = 0;
const sandbox = {
  module: { exports: {} }, TextEncoder, crypto: webcrypto,
  Response, AbortSignal, URL, URLSearchParams, FormData, Blob,
  Uint8Array, ArrayBuffer, atob: global.atob,
  fetch: async () => { providerCalls += 1; throw new Error('No provider call is allowed in preflight tests'); }
};
vm.runInNewContext(source.replace('export default {', 'module.exports = {'), sandbox);
const worker = sandbox.module.exports.default || sandbox.module.exports;

const png = new Uint8Array(Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==',
  'base64'
));

function digest(bytes) {
  return createHash('sha256').update(Buffer.from(bytes)).digest('hex');
}

function fixture(characterId) {
  const sha256 = digest(png);
  const candidateId = characterId + '-APPROVED-ANCHOR-001';
  const approvalId = characterId + '-APPROVAL-001';
  const lineageId = characterId + '-LINEAGE-001';
  const assetKey = 'characters/' + characterId + '/' + candidateId + '/' + sha256 + '.png';
  return {
    candidate: {
      character_id: characterId, candidate_id: candidateId, status: 'APPROVED',
      sha256, asset_key: assetKey, approval_record_id: approvalId,
      source_lineage_id: lineageId
    },
    approval: {
      approval_record_id: approvalId, status: 'APPROVED', character_id: characterId,
      candidate_id: candidateId, sha256, approved_by: 'explicit-offline-test',
      approved_at: '2026-12-01T00:00:00.000Z'
    },
    lineage: {
      lineage_id: lineageId, character_id: characterId,
      candidate_id: candidateId, operation: 'original_capture'
    },
    assetKey
  };
}

const luna = fixture('LUNA');
const leo = fixture('LEO');
const registry = {
  schema_version: 1, revision: 7,
  candidates: [luna.candidate, leo.candidate],
  approvals: [luna.approval, leo.approval],
  lineage: [luna.lineage, leo.lineage]
};

async function invoke(registryValue, options = {}, clientBody = {}) {
  const assets = options.assets || new Map([
    [luna.assetKey, png], [leo.assetKey, png]
  ]);
  const env = {
    LUNA_ACCESS_TOKEN: 'test-token',
    ...(options.registryConfigured === false ? {} : {
      LUNA_CHARACTER_REFERENCE_REGISTRY: {
        get: async key => {
          assert.equal(key, 'registry:v1');
          if (options.registryReadFails) throw new Error('simulated registry read failure');
          return registryValue;
        }
      }
    }),
    ...(options.assetConfigured === false ? {} : {
      LUNA_REFERENCE_ASSETS: {
        get: async key => {
          if (options.assetReadFailsFor === key) throw new Error('simulated R2 read failure');
          const bytes = assets.get(key);
          if (!bytes) return null;
          return {
            size: bytes.byteLength,
            customMetadata: { sha256: key.split('/').pop().replace('.png', '') },
            arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
          };
        }
      }
    })
  };
  const request = {
    method: 'POST',
    headers: { get(name) {
      return name === 'Origin' ? 'https://madahisaeid200-glitch.github.io'
        : name === 'Authorization' ? 'Bearer test-token'
        : name === 'Content-Type' ? 'application/json' : null;
    }},
    json: async () => ({ mode: 'verify_character_anchor_pair', ...clientBody })
  };
  const response = await worker.fetch(request, env);
  return { status: response.status, body: await response.json() };
}

(async () => {
  let result = await invoke(registry, {}, {
    characterId: 'LEO', candidateId: 'BROWSER-CONTROLLED',
    referenceSha256: '0'.repeat(64), approvalRecordId: 'BROWSER-APPROVAL',
    reference_status: 'APPROVED'
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.code, 'BOTH_CHARACTER_ANCHOR_BYTES_VERIFIED');
  assert.equal(result.body.anchors.LUNA.verified, true);
  assert.equal(result.body.anchors.LEO.verified, true);
  assert.equal(result.body.referenceBytesVerified, true);
  assert.equal(result.body.faceIdentityVerified, false);
  assert.equal(result.body.generationAuthorized, false);
  assert.equal(result.body.generationStarted, false);
  assert.equal(result.body.providerCalled, false);

  result = await invoke(registry, { registryConfigured: false });
  assert.equal(result.status, 423);
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_REGISTRY_NOT_CONFIGURED');

  result = await invoke(registry, { registryReadFails: true });
  assert.equal(result.body.code, 'CHARACTER_REFERENCE_REGISTRY_UNREADABLE');

  const noLeo = structuredClone(registry);
  noLeo.candidates = noLeo.candidates.filter(item => item.character_id !== 'LEO');
  result = await invoke(noLeo);
  assert.equal(result.body.code, 'APPROVED_CHARACTER_ANCHOR_MISSING');
  assert.equal(result.body.characterId, 'LEO');

  const duplicateLuna = structuredClone(registry);
  duplicateLuna.candidates.push({ ...luna.candidate, candidate_id: 'LUNA-SECOND-APPROVED' });
  result = await invoke(duplicateLuna);
  assert.equal(result.body.code, 'MULTIPLE_APPROVED_CHARACTER_ANCHORS');

  result = await invoke(registry, { assetConfigured: false });
  assert.equal(result.body.code, 'CHARACTER_ANCHOR_VERIFICATION_FAILED');
  assert.equal(result.body.anchors.LUNA.code, 'CHARACTER_REFERENCE_ASSET_BINDING_NOT_CONFIGURED');

  result = await invoke(registry, { assetReadFailsFor: leo.assetKey });
  assert.equal(result.body.code, 'CHARACTER_ANCHOR_VERIFICATION_FAILED');
  assert.equal(result.body.failedCharacter, 'LEO');

  const altered = new Uint8Array(png);
  altered[altered.length - 2] ^= 1;
  const alteredAssets = new Map([[luna.assetKey, png], [leo.assetKey, altered]]);
  result = await invoke(registry, { assets: alteredAssets });
  assert.equal(result.body.code, 'CHARACTER_ANCHOR_VERIFICATION_FAILED');
  assert.equal(result.body.failedCharacter, 'LEO');
  assert.equal(result.body.anchors.LEO.code, 'CHARACTER_REFERENCE_ASSET_HASH_MISMATCH');

  const revoked = structuredClone(registry);
  revoked.approvals[1].status = 'REVOKED';
  revoked.approvals[1].revoked_at = '2026-12-02T00:00:00.000Z';
  result = await invoke(revoked);
  assert.equal(result.body.code, 'CHARACTER_ANCHOR_VERIFICATION_FAILED');
  assert.equal(result.body.failedCharacter, 'LEO');

  assert.equal(providerCalls, 0, 'Preflight must not call any AI/provider endpoint');
  console.log('PASS: Worker dual-anchor route trusts only the server registry and private R2 bytes.');
  console.log('PASS: missing/duplicate anchors, revoked approval, storage failure and byte tampering fail closed.');
  console.log('PASS: no provider calls, face-identity claim, budget authorization or generation.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
