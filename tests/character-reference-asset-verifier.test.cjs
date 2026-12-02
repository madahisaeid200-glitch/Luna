'use strict';

const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { verifyCharacterReferenceAsset } =
  require('../diagnostics/character-reference-asset-verifier.cjs');

(async () => {
  const bytes = new TextEncoder().encode('immutable LUNA reference fixture');
  const digestBuffer = await webcrypto.subtle.digest('SHA-256', bytes);
  const sha256 = [...new Uint8Array(digestBuffer)]
    .map(value => value.toString(16).padStart(2, '0')).join('');
  const candidate = {
    candidate_id: 'LUNA-TEST-REFERENCE',
    status: 'APPROVED',
    asset_locator: 'private-test:reference-001',
    sha256
  };
  const resolveAsset = async locator => {
    assert.equal(locator, candidate.asset_locator);
    return bytes;
  };

  const valid = await verifyCharacterReferenceAsset(
    { candidate }, { resolveAsset, crypto: webcrypto }
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.code, 'REFERENCE_BYTES_VERIFIED_GENERATION_NOT_AUTHORIZED');
  assert.equal(valid.generationAuthorized, false);
  assert.equal(valid.sha256, sha256);
  assert.equal(valid.byteLength, bytes.byteLength);

  const changedBytes = new TextEncoder().encode('tampered LUNA reference fixture');
  const mismatch = await verifyCharacterReferenceAsset(
    { candidate }, { resolveAsset: async () => changedBytes, crypto: webcrypto }
  );
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.code, 'REFERENCE_DIGEST_MISMATCH');
  assert.equal(mismatch.generationAuthorized, false);

  for (const [input, deps, code] of [
    [{ candidate: { ...candidate, status: 'EXPERIMENTAL' } }, { resolveAsset, crypto: webcrypto }, 'REFERENCE_NOT_APPROVED'],
    [{ candidate }, { crypto: webcrypto }, 'PRIVATE_ASSET_RESOLVER_UNAVAILABLE'],
    [{ candidate }, { resolveAsset: async () => null, crypto: webcrypto }, 'PRIVATE_ASSET_NOT_FOUND'],
    [{ candidate }, { resolveAsset: async () => 'not bytes', crypto: webcrypto }, 'PRIVATE_ASSET_BYTES_INVALID'],
    [{ candidate }, { resolveAsset: async () => new Uint8Array(0), crypto: webcrypto }, 'PRIVATE_ASSET_EMPTY'],
    [{ candidate }, { resolveAsset, crypto: webcrypto, maxBytes: 4 }, 'PRIVATE_ASSET_TOO_LARGE'],
    [{ candidate }, { resolveAsset }, 'SHA256_CRYPTO_UNAVAILABLE'],
    [{ candidate: { ...candidate, sha256: 'bad' } }, { resolveAsset, crypto: webcrypto }, 'EXPECTED_DIGEST_INVALID'],
    [{ candidate: { ...candidate, asset_locator: '' } }, { resolveAsset, crypto: webcrypto }, 'ASSET_LOCATOR_MISSING']
  ]) {
    const result = await verifyCharacterReferenceAsset(input, deps);
    assert.equal(result.ok, false);
    assert.equal(result.code, code);
    assert.equal(result.generationAuthorized, false);
  }

  const readFailure = await verifyCharacterReferenceAsset(
    { candidate }, { resolveAsset: async () => { throw new Error('private storage unavailable'); }, crypto: webcrypto }
  );
  assert.equal(readFailure.code, 'PRIVATE_ASSET_READ_FAILED');

  console.log('Private reference byte-integrity verifier: all offline assertions passed.');
  console.log('Digest match is explicitly non-authorizing; no storage, network, or provider was accessed.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
