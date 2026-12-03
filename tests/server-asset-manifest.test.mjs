import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildServerAssetManifest,
  verifyServerAssetBytes
} from "../diagnostics/server-asset-manifest.mjs";

const png = new Uint8Array([
  0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,
  0x00,0x00,0x00,0x00
]);

test("creates a server-computed immutable manifest bound to exact image bytes", async () => {
  const manifest = await buildServerAssetManifest({
    assetId: "asset-scene-01-v1",
    episodeId: "episode-01",
    kind: "image",
    mimeType: "image/png",
    bytes: png,
    createdAt: "2026-12-03T10:00:00.000Z"
  });
  assert.equal(manifest.byteLength, png.byteLength);
  assert.match(manifest.sha256, /^[a-f0-9]{64}$/);
  assert.equal(manifest.storageKey, "episodes/episode-01/assets/asset-scene-01-v1/" + manifest.sha256);
  assert.equal(manifest.provenance, "SERVER_COMPUTED_BYTES");
  assert.equal(manifest.clientDigestTrusted, false);
  assert.equal(Object.isFrozen(manifest), true);
  assert.equal((await verifyServerAssetBytes(manifest, png)).valid, true);
});

test("rejects tampered bytes and content-type spoofing", async () => {
  const manifest = await buildServerAssetManifest({
    assetId: "asset-scene-02-v1", episodeId: "episode-02",
    kind: "image", mimeType: "image/png", bytes: png
  });
  const tampered = png.slice();
  tampered[9] = 0xff;
  assert.equal((await verifyServerAssetBytes(manifest, tampered)).code, "ASSET_CONTENT_SIGNATURE_MISMATCH");
  await assert.rejects(() => buildServerAssetManifest({
    assetId: "asset-scene-03-v1", episodeId: "episode-03",
    kind: "image", mimeType: "image/jpeg", bytes: png
  }), /ASSET_MANIFEST_SIGNATURE_MISMATCH/);
});

test("rejects client-controlled identifiers, unsupported media and unverified video", async () => {
  await assert.rejects(() => buildServerAssetManifest({
    assetId: "../escape", episodeId: "episode-04",
    kind: "image", mimeType: "image/png", bytes: png
  }), /ASSET_MANIFEST_ID_INVALID/);
  await assert.rejects(() => buildServerAssetManifest({
    assetId: "asset-04", episodeId: "episode-04",
    kind: "audio", mimeType: "image/png", bytes: png
  }), /ASSET_MANIFEST_KIND_INVALID/);
  await assert.rejects(() => buildServerAssetManifest({
    assetId: "video-04", episodeId: "episode-04",
    kind: "video", mimeType: "image/png", bytes: png
  }), /ASSET_MANIFEST_VIDEO_DECODER_REQUIRED/);
});

test("rejects invalid timestamps and tampered manifest metadata on readback", async () => {
  await assert.rejects(() => buildServerAssetManifest({
    assetId: "asset-bad-time", episodeId: "episode-05",
    kind: "image", mimeType: "image/png", bytes: png, createdAt: "yesterday"
  }), /ASSET_MANIFEST_TIMESTAMP_INVALID/);

  const manifest = await buildServerAssetManifest({
    assetId: "asset-scene-05", episodeId: "episode-05",
    kind: "image", mimeType: "image/png", bytes: png,
    createdAt: "2026-12-03T10:00:00.000Z"
  });
  const mutations = [
    { ...manifest, storageKey: "episodes/other/assets/forged/" + manifest.sha256 },
    { ...manifest, episodeId: "../other" },
    { ...manifest, kind: "video" },
    { ...manifest, clientDigestTrusted: true },
    { ...manifest, createdAt: "not-a-date" },
    { ...manifest, byteLength: -1 }
  ];
  for (const altered of mutations) {
    assert.equal((await verifyServerAssetBytes(altered, png)).code, "ASSET_MANIFEST_INVALID");
  }
});

console.log("PASS: asset manifest hashes are computed from exact server-side bytes.");
console.log("PASS: stored-byte verification detects tampering and MIME spoofing.");
console.log("PASS: metadata, storage-key derivation and timestamps are revalidated on readback.");
console.log("PASS: video assets remain blocked until a trusted decoder/provenance path exists.");
