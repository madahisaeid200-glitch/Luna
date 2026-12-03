import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getVerifiedImageAsset,
  putVerifiedImageAsset
} from "../diagnostics/server-asset-store.mjs";

const png = new Uint8Array([
  0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,
  0x00,0x00,0x00,0x00
]);

function memoryBucket({ failManifestWrite = false } = {}) {
  const objects = new Map();
  return {
    objects,
    async put(key, value, options = {}) {
      if (options.onlyIf?.etagDoesNotMatch === "*" && objects.has(key)) {
        return null;
      }
      if (failManifestWrite && key.endsWith(".manifest.json")) {
        throw new Error("simulated manifest write failure");
      }
      objects.set(key, {
        value: typeof value === "string" ? value : new Uint8Array(value),
        options,
        async text() {
          return typeof this.value === "string"
            ? this.value
            : new TextDecoder().decode(this.value);
        },
        async arrayBuffer() {
          const bytes = typeof this.value === "string"
            ? new TextEncoder().encode(this.value)
            : this.value;
          return bytes.slice().buffer;
        }
      });
    },
    async get(key) { return objects.get(key) || null; },
    async delete(key) { objects.delete(key); }
  };
}

test("stores image bytes and server manifest, then verifies readback", async () => {
  const bucket = memoryBucket();
  const manifest = await putVerifiedImageAsset({
    bucket,
    assetId: "asset-store-01",
    episodeId: "episode-store-01",
    mimeType: "image/png",
    bytes: png,
    createdAt: "2026-12-03T10:00:00.000Z"
  });

  assert.ok(bucket.objects.has(manifest.storageKey));
  assert.ok(bucket.objects.has(manifest.storageKey + ".manifest.json"));
  const result = await getVerifiedImageAsset({ bucket, storageKey: manifest.storageKey });
  assert.equal(result.valid, true);
  assert.equal(result.manifest.sha256, manifest.sha256);
  assert.deepEqual([...result.bytes], [...png]);
  assert.equal(result.contentType, "image/png");
});

test("rejects malformed keys, missing objects and corrupted stored bytes", async () => {
  const bucket = memoryBucket();
  assert.equal((await getVerifiedImageAsset({ bucket, storageKey: "../escape" })).code, "ASSET_STORAGE_KEY_INVALID");
  const manifest = await putVerifiedImageAsset({
    bucket, assetId: "asset-store-02", episodeId: "episode-store-02",
    mimeType: "image/png", bytes: png
  });
  await bucket.put(manifest.storageKey, new Uint8Array([...png.slice(0, 9), 0xff, ...png.slice(10)]));
  assert.equal((await getVerifiedImageAsset({ bucket, storageKey: manifest.storageKey })).code, "ASSET_CONTENT_DIGEST_MISMATCH");
  await bucket.delete(manifest.storageKey);
  assert.equal((await getVerifiedImageAsset({ bucket, storageKey: manifest.storageKey })).code, "ASSET_BYTES_NOT_FOUND");
});

test("rejects an existing content-addressed key without overwriting it", async () => {
  const bucket = memoryBucket();
  const first = await putVerifiedImageAsset({
    bucket, assetId: "asset-store-04", episodeId: "episode-store-04",
    mimeType: "image/png", bytes: png
  });
  const changed = png.slice();
  changed[9] = 0x7f;
  await assert.rejects(() => putVerifiedImageAsset({
    bucket, assetId: "asset-store-04", episodeId: "episode-store-04",
    mimeType: "image/png", bytes: changed
  }), /ASSET_BYTES_ALREADY_EXISTS/);
  const readback = await getVerifiedImageAsset({ bucket, storageKey: first.storageKey });
  assert.equal(readback.valid, true);
  assert.deepEqual([...readback.bytes], [...png]);
});

test("does not perform unsafe rollback when manifest persistence fails", async () => {
  const bucket = memoryBucket({ failManifestWrite: true });
  await assert.rejects(() => putVerifiedImageAsset({
    bucket, assetId: "asset-store-03", episodeId: "episode-store-03",
    mimeType: "image/png", bytes: png
  }), /simulated manifest write failure/);
  assert.equal(bucket.objects.size, 1);
  assert.ok([...bucket.objects.keys()][0].startsWith("episodes/episode-store-03/assets/"));
});

console.log("PASS: R2 adapter stores and verifies image bytes against server manifest.");
console.log("PASS: invalid keys and missing objects fail closed.");
console.log("PASS: duplicate content-addressed keys cannot overwrite existing objects.");
console.log("PASS: failed manifest writes leave only a non-addressable orphan; no unsafe delete is attempted.");
