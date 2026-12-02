'use strict';

const LOCATOR_PATTERN = /^characters\/(LUNA|LEO)\/([A-Z0-9][A-Z0-9._-]{2,95})\/([a-f0-9]{64})\.(png|jpe?g|webp)$/i;

/**
 * Build a resolver for a private Cloudflare R2 bucket binding.
 * The bucket must not have a public development URL or public custom domain.
 * Locators are constrained to a character/candidate/digest object key; no
 * arbitrary URL, traversal, or caller-controlled bucket selection is allowed.
 */
function createPrivateR2ReferenceResolver(bucket) {
  if (!bucket || typeof bucket.get !== 'function') {
    throw new TypeError('A private R2 bucket binding with get() is required.');
  }

  return async function resolvePrivateReference(locator) {
    if (typeof locator !== 'string' || !LOCATOR_PATTERN.test(locator)) {
      throw new Error('Private reference locator is invalid.');
    }
    const object = await bucket.get(locator);
    if (!object) return null;
    if (!object.body || typeof object.arrayBuffer !== 'function') {
      throw new Error('Private R2 object body is unavailable.');
    }
    const bytes = await object.arrayBuffer();
    if (!(bytes instanceof ArrayBuffer)) {
      throw new Error('Private R2 object did not return an ArrayBuffer.');
    }
    // Metadata is checked as an additional consistency signal; the caller
    // still hashes the actual bytes and compares them with the signed registry.
    const metadataDigest = object.customMetadata && object.customMetadata.sha256;
    const locatorDigest = locator.match(LOCATOR_PATTERN)[3].toLowerCase();
    if (typeof metadataDigest !== 'string' ||
        metadataDigest.toLowerCase() !== locatorDigest) {
      throw new Error('Private R2 object digest metadata is missing or inconsistent.');
    }
    return new Uint8Array(bytes);
  };
}

module.exports = { createPrivateR2ReferenceResolver, LOCATOR_PATTERN };
