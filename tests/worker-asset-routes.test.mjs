import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../worker.js";

const origin = "https://madahisaeid200-glitch.github.io";
const token = "test-owner-token";
const png = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x00
]);
const pngDataUrl = "data:image/png;base64," + Buffer.from(png).toString("base64");

function post(body, requestToken = token) {
  return new Request("https://luna-worker.test/", {
    method: "POST",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      Authorization: "Bearer " + requestToken
    },
    body: JSON.stringify(body)
  });
}

function memoryBucket() {
  const objects = new Map();
  return {
    objects,
    async put(key, value, options = {}) {
      if (options.onlyIf?.etagDoesNotMatch === "*" && objects.has(key)) return null;
      const stored = typeof value === "string" ? value : new Uint8Array(value);
      const storedBytes = typeof stored === "string" ? new TextEncoder().encode(stored) : stored;
      objects.set(key, {
        size: storedBytes.byteLength,
        async text() {
          return typeof stored === "string" ? stored : new TextDecoder().decode(stored);
        },
        async arrayBuffer() {
          const bytes = typeof stored === "string" ? new TextEncoder().encode(stored) : stored;
          return bytes.slice().buffer;
        }
      });
      return { key };
    },
    async get(key) { return objects.get(key) || null; }
  };
}

test("asset routes fail closed when private R2 binding is absent", async () => {
  const put = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-route-01", image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token });
  assert.equal(put.status, 503);
  assert.equal((await put.json()).code, "ASSET_STORE_NOT_CONFIGURED");

  const get = await worker.fetch(post({
    mode: "asset_get", storageKey: "episodes/episode-route-01/assets/x/" + "a".repeat(64)
  }), { LUNA_ACCESS_TOKEN: token });
  assert.equal(get.status, 503);
  assert.equal((await get.json()).code, "ASSET_STORE_NOT_CONFIGURED");
});

test("authenticated asset upload stores server manifest and readback verifies exact bytes", async () => {
  const bucket = memoryBucket();
  const upload = await worker.fetch(post({
    mode: "asset_put",
    episodeId: "episode-route-02",
    image: pngDataUrl,
    sha256: "client-forged-digest",
    storageKey: "client/controlled/key",
    assetId: "client-controlled-id"
  }), { LUNA_ACCESS_TOKEN: token, LUNA_ASSETS: bucket });
  assert.equal(upload.status, 200);
  const uploaded = await upload.json();
  assert.equal(uploaded.ok, true);
  assert.match(uploaded.manifest.assetId, /^[a-f0-9]{32}$/);
  assert.equal(uploaded.manifest.episodeId, "episode-route-02");
  assert.equal(uploaded.manifest.sha256.length, 64);
  assert.equal(uploaded.manifest.provenance, "SERVER_COMPUTED_BYTES");
  assert.equal(uploaded.manifest.storageKey.includes("client/controlled"), false);
  assert.equal(bucket.objects.size, 2);

  const download = await worker.fetch(post({
    mode: "asset_get",
    storageKey: uploaded.manifest.storageKey
  }), { LUNA_ACCESS_TOKEN: token, LUNA_ASSETS: bucket });
  assert.equal(download.status, 200);
  const restored = await download.json();
  assert.equal(restored.ok, true);
  assert.equal(restored.manifest.sha256, uploaded.manifest.sha256);
  assert.equal(restored.dataUrl, pngDataUrl);
});

test("asset upload rejects MIME/signature mismatch and unsafe episode identifiers", async () => {
  const bucket = memoryBucket();
  const spoofed = await worker.fetch(post({
    mode: "asset_put",
    episodeId: "episode-route-03",
    image: pngDataUrl.replace("image/png", "image/jpeg")
  }), { LUNA_ACCESS_TOKEN: token, LUNA_ASSETS: bucket });
  assert.equal(spoofed.status, 400);
  assert.equal(bucket.objects.size, 0);

  const invalidEpisode = await worker.fetch(post({
    mode: "asset_put",
    episodeId: "../escape",
    image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token, LUNA_ASSETS: bucket });
  assert.equal(invalidEpisode.status, 400);
  assert.equal(bucket.objects.size, 0);
});

test("asset retrieval hides R2 read exceptions behind a safe 502 response", async () => {
  const failingBucket = {
    async put() { throw new Error("private bucket internal diagnostic"); },
    async get() { throw new Error("private bucket internal diagnostic"); }
  };
  const response = await worker.fetch(post({
    mode: "asset_get",
    storageKey: "episodes/episode-route-05/assets/asset-05/" + "a".repeat(64)
  }), { LUNA_ACCESS_TOKEN: token, LUNA_ASSETS: failingBucket });
  assert.equal(response.status, 502);
  const payload = await response.json();
  assert.equal(payload.code, "ASSET_STORE_READ_FAILED");
  assert.equal(payload.error.includes("private bucket internal diagnostic"), false);
});

test("asset routes reject invalid owner credentials before storage access", async () => {
  const bucket = memoryBucket();
  const response = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-route-04", image: pngDataUrl
  }, "wrong-token"), { LUNA_ACCESS_TOKEN: token, LUNA_ASSETS: bucket });
  assert.equal(response.status, 401);
  assert.equal(bucket.objects.size, 0);
});
