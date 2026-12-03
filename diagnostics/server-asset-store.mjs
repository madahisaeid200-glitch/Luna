import {
  buildServerAssetManifest,
  verifyServerAssetBytes
} from "./server-asset-manifest.mjs";

function requireBucket(bucket) {
  if (!bucket || typeof bucket.put !== "function" ||
      typeof bucket.get !== "function" || typeof bucket.delete !== "function") {
    throw new TypeError("ASSET_STORE_BINDING_INVALID");
  }
}

function manifestKey(storageKey) {
  return storageKey + ".manifest.json";
}

/**
 * Writes bytes first and the server-computed manifest second. If manifest
 * persistence fails, the newly written object is deleted to avoid an
 * unaddressable asset. The caller must pass a private, authenticated R2 bucket.
 */
export async function putVerifiedImageAsset({
  bucket,
  assetId,
  episodeId,
  mimeType,
  bytes,
  createdAt
} = {}) {
  requireBucket(bucket);
  const manifest = await buildServerAssetManifest({
    assetId, episodeId, kind: "image", mimeType, bytes, createdAt
  });

  await bucket.put(manifest.storageKey, bytes, {
    httpMetadata: { contentType: mimeType },
    customMetadata: {
      schemaVersion: "1",
      assetId,
      episodeId,
      sha256: manifest.sha256
    },
    onlyIf: { etagDoesNotMatch: "*" }
  });

  try {
    await bucket.put(manifestKey(manifest.storageKey), JSON.stringify(manifest), {
      httpMetadata: { contentType: "application/json" },
      onlyIf: { etagDoesNotMatch: "*" }
    });
  } catch (error) {
    await bucket.delete(manifest.storageKey);
    throw error;
  }

  return manifest;
}

/** Loads a manifest and bytes from the same server-derived object key. */
export async function getVerifiedImageAsset({ bucket, storageKey } = {}) {
  requireBucket(bucket);
  if (typeof storageKey !== "string" ||
      !/^episodes\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}\/assets\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}\/[a-f0-9]{64}$/.test(storageKey)) {
    return { valid: false, code: "ASSET_STORAGE_KEY_INVALID" };
  }

  const manifestObject = await bucket.get(manifestKey(storageKey));
  if (!manifestObject) return { valid: false, code: "ASSET_MANIFEST_NOT_FOUND" };

  let manifest;
  try {
    manifest = JSON.parse(await manifestObject.text());
  } catch {
    return { valid: false, code: "ASSET_MANIFEST_UNREADABLE" };
  }
  if (manifest?.storageKey !== storageKey) {
    return { valid: false, code: "ASSET_MANIFEST_KEY_MISMATCH" };
  }

  const assetObject = await bucket.get(storageKey);
  if (!assetObject) return { valid: false, code: "ASSET_BYTES_NOT_FOUND" };
  const bytes = new Uint8Array(await assetObject.arrayBuffer());
  const verification = await verifyServerAssetBytes(manifest, bytes);
  if (!verification.valid) return verification;

  return {
    valid: true,
    manifest,
    bytes,
    contentType: manifest.mimeType
  };
}
