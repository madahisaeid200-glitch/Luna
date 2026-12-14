import {
  buildServerAssetManifest,
  verifyServerAssetBytes
} from "./server-asset-manifest.mjs";

function requireBucket(bucket) {
  if (!bucket || typeof bucket.put !== "function" ||
      typeof bucket.get !== "function") {
    throw new TypeError("ASSET_STORE_BINDING_INVALID");
  }
}

function manifestKey(storageKey) {
  return storageKey + ".manifest.json";
}

/**
 * Create-only writes prevent replacement of existing objects. A failed
 * sidecar write intentionally leaves any newly-created bytes untouched:
 * unconditional rollback could delete an object another concurrent request
 * has already adopted. Orphans are safe and can be reconciled separately.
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

  const storedBytes = await bucket.put(manifest.storageKey, bytes, {
    httpMetadata: { contentType: mimeType },
    customMetadata: {
      schemaVersion: "1",
      assetId,
      episodeId,
      sha256: manifest.sha256
    },
    onlyIf: { etagDoesNotMatch: "*" }
  });

  if (storedBytes === null) {
    throw new Error("ASSET_BYTES_ALREADY_EXISTS");
  }

  const storedManifest = await bucket.put(
    manifestKey(manifest.storageKey),
    JSON.stringify(manifest),
    {
      httpMetadata: { contentType: "application/json" },
      onlyIf: { etagDoesNotMatch: "*" }
    }
  );

  if (storedManifest === null) {
    // Do not delete the bytes: another request may already depend on them.
    const existing = await getVerifiedImageAsset({
      bucket,
      storageKey: manifest.storageKey
    });
    if (existing.valid &&
        JSON.stringify(existing.manifest) === JSON.stringify(manifest)) {
      return existing.manifest;
    }
    throw new Error("ASSET_MANIFEST_ALREADY_EXISTS");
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
  if (!Number.isSafeInteger(manifestObject.size) || manifestObject.size < 1 ||
      manifestObject.size > 16 * 1024) {
    return { valid: false, code: "ASSET_MANIFEST_SIZE_INVALID" };
  }

  let manifest;
  try {
    const rawManifest = await manifestObject.text();
    if (new TextEncoder().encode(rawManifest).byteLength !== manifestObject.size) {
      return { valid: false, code: "ASSET_MANIFEST_SIZE_MISMATCH" };
    }
    manifest = JSON.parse(rawManifest);
  } catch {
    return { valid: false, code: "ASSET_MANIFEST_UNREADABLE" };
  }
  if (manifest?.storageKey !== storageKey) {
    return { valid: false, code: "ASSET_MANIFEST_KEY_MISMATCH" };
  }
  if (!Number.isSafeInteger(manifest.byteLength) || manifest.byteLength < 1 ||
      manifest.byteLength > 8 * 1024 * 1024) {
    return { valid: false, code: "ASSET_MANIFEST_SIZE_INVALID" };
  }

  const assetObject = await bucket.get(storageKey);
  if (!assetObject) return { valid: false, code: "ASSET_BYTES_NOT_FOUND" };
  if (!Number.isSafeInteger(assetObject.size) ||
      assetObject.size !== manifest.byteLength ||
      assetObject.size > 8 * 1024 * 1024) {
    return { valid: false, code: "ASSET_BYTES_SIZE_MISMATCH" };
  }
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
