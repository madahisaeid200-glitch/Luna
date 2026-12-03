const MIME_SIGNATURES = {
  "image/png": bytes => bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a,
  "image/jpeg": bytes => bytes.length >= 3 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/webp": bytes => bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP" &&
    new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true) === bytes.length - 8
};

const HEX_256 = /^[a-f0-9]{64}$/;
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;

/**
 * Creates a server-owned manifest from the exact bytes received by a trusted
 * server. The caller must generate assetId and compute/store bytes server-side;
 * browser-provided hashes, keys, timestamps and provider assessments are not
 * accepted as inputs.
 */
export async function buildServerAssetManifest({
  assetId,
  episodeId,
  kind,
  mimeType,
  bytes,
  createdAt = new Date().toISOString()
} = {}) {
  if (typeof assetId !== "string" || !SAFE_ID.test(assetId) ||
      typeof episodeId !== "string" || !SAFE_ID.test(episodeId)) {
    throw new TypeError("ASSET_MANIFEST_ID_INVALID");
  }
  if (kind !== "image" && kind !== "video") throw new TypeError("ASSET_MANIFEST_KIND_INVALID");
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new TypeError("ASSET_MANIFEST_BYTES_INVALID");
  }
  if (typeof mimeType !== "string" || !MIME_SIGNATURES[mimeType] ||
      !MIME_SIGNATURES[mimeType](bytes)) {
    throw new TypeError("ASSET_MANIFEST_SIGNATURE_MISMATCH");
  }
  if (kind === "video") {
    throw new TypeError("ASSET_MANIFEST_VIDEO_DECODER_REQUIRED");
  }
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const storageKey = "episodes/" + episodeId + "/assets/" + assetId + "/" + sha256;
  return Object.freeze({
    schemaVersion: 1,
    assetId,
    episodeId,
    kind,
    mimeType,
    byteLength: bytes.byteLength,
    sha256,
    storageKey,
    createdAt,
    provenance: "SERVER_COMPUTED_BYTES",
    clientDigestTrusted: false,
    providerAssessmentAttached: false
  });
}

/** Recomputes digest and size from bytes read back from trusted storage. */
export async function verifyServerAssetBytes(manifest, bytes) {
  if (!manifest || manifest.schemaVersion !== 1 ||
      typeof manifest.sha256 !== "string" || !HEX_256.test(manifest.sha256) ||
      !(bytes instanceof Uint8Array) || bytes.byteLength !== manifest.byteLength) {
    return { valid: false, code: "ASSET_MANIFEST_INVALID" };
  }
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  if (actual !== manifest.sha256) return { valid: false, code: "ASSET_CONTENT_DIGEST_MISMATCH" };
  if (!MIME_SIGNATURES[manifest.mimeType]?.(bytes)) {
    return { valid: false, code: "ASSET_CONTENT_SIGNATURE_MISMATCH" };
  }
  return { valid: true, assetId: manifest.assetId, episodeId: manifest.episodeId, sha256: actual };
}
