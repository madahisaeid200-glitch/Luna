'use strict';

const SHA256 = /^[a-f0-9]{64}$/;
const DEFAULT_MAX_BYTES = 20 * 1024 * 1024;

function fail(code) {
  return { ok: false, code, generationAuthorized: false };
}

function toBytes(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return null;
}

function toHex(buffer) {
  return [...new Uint8Array(buffer)]
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Verify the exact bytes returned by a trusted private-asset resolver.
 * The resolver and Web Crypto implementation are injected so this module
 * performs no storage/network access and is testable offline.
 *
 * A successful digest check is evidence of byte integrity only. It does not
 * approve a character, establish source lineage, or authorize generation.
 */
async function verifyCharacterReferenceAsset(input, dependencies = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return fail('INVALID_INPUT');
  }
  const candidate = input.candidate;
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return fail('CANDIDATE_MISSING');
  }
  if (candidate.status !== 'APPROVED') return fail('REFERENCE_NOT_APPROVED');
  if (typeof candidate.asset_locator !== 'string' || !candidate.asset_locator.trim()) {
    return fail('ASSET_LOCATOR_MISSING');
  }
  if (typeof candidate.sha256 !== 'string' || !SHA256.test(candidate.sha256)) {
    return fail('EXPECTED_DIGEST_INVALID');
  }
  const resolver = dependencies.resolveAsset;
  if (typeof resolver !== 'function') return fail('PRIVATE_ASSET_RESOLVER_UNAVAILABLE');

  let resolved;
  try {
    resolved = await resolver(candidate.asset_locator);
  } catch {
    return fail('PRIVATE_ASSET_READ_FAILED');
  }
  if (resolved === null || resolved === undefined) return fail('PRIVATE_ASSET_NOT_FOUND');
  const bytes = toBytes(resolved);
  if (!bytes) return fail('PRIVATE_ASSET_BYTES_INVALID');
  const maxBytes = Number.isInteger(dependencies.maxBytes) && dependencies.maxBytes > 0
    ? dependencies.maxBytes
    : DEFAULT_MAX_BYTES;
  if (bytes.byteLength === 0) return fail('PRIVATE_ASSET_EMPTY');
  if (bytes.byteLength > maxBytes) return fail('PRIVATE_ASSET_TOO_LARGE');

  const cryptoProvider = dependencies.crypto;
  if (!cryptoProvider || !cryptoProvider.subtle ||
      typeof cryptoProvider.subtle.digest !== 'function') {
    return fail('SHA256_CRYPTO_UNAVAILABLE');
  }

  let actualDigest;
  try {
    actualDigest = toHex(await cryptoProvider.subtle.digest('SHA-256', bytes));
  } catch {
    return fail('SHA256_COMPUTATION_FAILED');
  }
  if (actualDigest !== candidate.sha256) {
    return {
      ...fail('REFERENCE_DIGEST_MISMATCH'),
      expectedSha256: candidate.sha256,
      actualSha256: actualDigest
    };
  }

  return {
    ok: true,
    code: 'REFERENCE_BYTES_VERIFIED_GENERATION_NOT_AUTHORIZED',
    generationAuthorized: false,
    candidate_id: typeof candidate.candidate_id === 'string' ? candidate.candidate_id : null,
    byteLength: bytes.byteLength,
    sha256: actualDigest
  };
}

module.exports = { verifyCharacterReferenceAsset };
