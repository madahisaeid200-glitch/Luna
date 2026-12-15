import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const source = await readFile(new URL("../worker.js", import.meta.url), "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const worker = (await import(moduleUrl)).default;

class MemoryR2 {
  objects = new Map();
  async get(key) {
    const item = this.objects.get(key);
    if (!item) return null;
    const bytes = item.bytes.slice();
    return {
      size: bytes.length,
      customMetadata: item.customMetadata,
      httpMetadata: item.httpMetadata,
      async json() { return JSON.parse(new TextDecoder().decode(bytes)); },
      async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); }
    };
  }
  async head(key) {
    const item = this.objects.get(key);
    return item ? { size: item.bytes.length, customMetadata: item.customMetadata } : null;
  }
  async put(key, value, options = {}) {
    const bytes = typeof value === "string" ? new TextEncoder().encode(value) : new Uint8Array(value);
    this.objects.set(key, { bytes, customMetadata: options.customMetadata || {}, httpMetadata: options.httpMetadata || {} });
  }
  async list({ prefix }) {
    return { objects: [...this.objects.entries()].filter(([key]) => key.startsWith(prefix)).map(([key, item]) => ({
      key, size: item.bytes.length, customMetadata: item.customMetadata, uploaded: new Date()
    })) };
  }
}

const token = "test-token-with-more-than-24-characters";
async function post(body, bucket = new MemoryR2(), auth = token) {
  const request = new Request("https://worker.example/", {
    method: "POST",
    headers: { Origin: "https://madahisaeid200-glitch.github.io", Authorization: "Bearer " + auth, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const response = await worker.fetch(request, { LUNA_ACCESS_TOKEN: token, IDENTITY_BUCKET: bucket });
  return { response, data: await response.json(), bucket };
}

test("identity routes require the private R2 binding", async () => {
  const request = new Request("https://worker.example/", {
    method: "POST",
    headers: { Origin: "https://madahisaeid200-glitch.github.io", Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "identity_status" })
  });
  const response = await worker.fetch(request, { LUNA_ACCESS_TOKEN: token });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "IDENTITY_STORE_UNAVAILABLE");
});

test("identity routes reject missing or incorrect access tokens", async () => {
  const { response } = await post({ mode: "identity_status" }, new MemoryR2(), "wrong-token");
  assert.equal(response.status, 401);
});

test("candidate upload stays unverified until explicit approval", async () => {
  const bucket = new MemoryR2();
  const upload = await post({ mode: "identity_upload", characterId: "LUNA", image: "data:image/png;base64,aGVsbG8=" }, bucket);
  assert.equal(upload.response.status, 201);
  assert.equal(upload.data.status, "UNVERIFIED");
  const denied = await post({
    mode: "identity_approve", characterId: "LUNA", assetId: upload.data.assetId,
    expectedCurrentVersion: null
  }, bucket);
  assert.equal(denied.response.status, 400);
  assert.equal((await post({ mode: "identity_manifest" }, bucket)).data.ready, false);
});

test("approved canonical identity is versioned, hash-verified and exposed in manifest", async () => {
  const bucket = new MemoryR2();
  const upload = await post({ mode: "identity_upload", characterId: "LUNA", image: "data:image/png;base64,aGVsbG8=" }, bucket);
  const approved = await post({
    mode: "identity_approve", characterId: "LUNA", assetId: upload.data.assetId,
    expectedCurrentVersion: null, confirmation: "APPROVE_CANONICAL_IDENTITY"
  }, bucket);
  assert.equal(approved.response.status, 200);
  assert.equal(approved.data.canonical.packVersion, "LUNA-REF-v1");
  const preview = await post({ mode: "identity_asset_get", assetId: "identity/canonical/LUNA" }, bucket);
  assert.equal(preview.response.status, 200);
  assert.equal(preview.data.sha256, upload.data.sha256);
  const manifest = await post({ mode: "identity_manifest" }, bucket);
  assert.equal(manifest.response.status, 200);
  assert.equal(manifest.data.characters.LUNA.status, "APPROVED");
  assert.equal(manifest.data.characters.LEO.status, "MISSING");
  assert.equal(manifest.data.ready, false);
});

test("derived image records its canonical parent and refuses stale versions", async () => {
  const bucket = new MemoryR2();
  const upload = await post({ mode: "identity_upload", characterId: "LUNA", image: "data:image/png;base64,aGVsbG8=" }, bucket);
  const approved = await post({
    mode: "identity_approve", characterId: "LUNA", assetId: upload.data.assetId,
    expectedCurrentVersion: null, confirmation: "APPROVE_CANONICAL_IDENTITY"
  }, bucket);
  const canonical = approved.data.canonical;
  const stale = await post({
    mode: "identity_derived_register", characterId: "LUNA",
    canonicalPackVersion: "LUNA-REF-v0", canonicalSha256: canonical.sha256,
    parentAssetId: canonical.assetId, image: "data:image/png;base64,ZGVyaXZlZA=="
  }, bucket);
  assert.equal(stale.response.status, 409);
  assert.equal(stale.data.code, "CANONICAL_VERSION_MISMATCH");
  const registered = await post({
    mode: "identity_derived_register", characterId: "LUNA",
    canonicalPackVersion: canonical.packVersion, canonicalSha256: canonical.sha256,
    parentAssetId: canonical.assetId, provider: "test-provider",
    model: "test-image-edit", providerJobId: "test-job-1",
    image: "data:image/png;base64,ZGVyaXZlZA=="
  }, bucket);
  assert.equal(registered.response.status, 201);
  assert.equal(registered.data.lineage.status, "UNVERIFIED_DERIVATION");
  assert.equal(registered.data.lineage.parentAssetId, canonical.assetId);
  const preview = await post({ mode: "identity_asset_get", assetId: registered.data.lineage.assetId }, bucket);
  assert.equal(preview.response.status, 200);
  assert.equal(preview.data.sha256, registered.data.lineage.sha256);
});

test("tampered canonical asset fails closed on preview", async () => {
  const bucket = new MemoryR2();
  const upload = await post({ mode: "identity_upload", characterId: "LEO", image: "data:image/png;base64,aGVsbG8=" }, bucket);
  await post({
    mode: "identity_approve", characterId: "LEO", assetId: upload.data.assetId,
    expectedCurrentVersion: null, confirmation: "APPROVE_CANONICAL_IDENTITY"
  }, bucket);
  const item = bucket.objects.get(upload.data.assetId);
  item.bytes = new TextEncoder().encode("tampered");
  const preview = await post({ mode: "identity_asset_get", assetId: "identity/canonical/LEO" }, bucket);
  assert.equal(preview.response.status, 409);
  assert.equal(preview.data.code, "IDENTITY_HASH_MISMATCH");
});


test("derived scene image requires the exact current canonical version and direct parent", async () => {
  const bucket = new MemoryR2();
  const upload = await post({ mode: "identity_upload", characterId: "LUNA", image: "data:image/png;base64,aGVsbG8=" }, bucket);
  await post({
    mode: "identity_approve", characterId: "LUNA", assetId: upload.data.assetId,
    expectedCurrentVersion: null, confirmation: "APPROVE_CANONICAL_IDENTITY"
  }, bucket);
  const canonical = (await post({ mode: "identity_manifest" }, bucket)).data.characters.LUNA;
  const stale = await post({
    mode: "identity_derived_register", characterId: "LUNA",
    canonicalPackVersion: "LUNA-REF-v0", canonicalSha256: canonical.sha256,
    parentAssetId: canonical.assetId, image: "data:image/png;base64,aGVsbG8="
  }, bucket);
  assert.equal(stale.response.status, 409);
  assert.equal(stale.data.code, "CANONICAL_VERSION_MISMATCH");
  const wrongParent = await post({
    mode: "identity_derived_register", characterId: "LUNA",
    canonicalPackVersion: canonical.packVersion, canonicalSha256: canonical.sha256,
    parentAssetId: "identity/derived/LUNA/untrusted.png", image: "data:image/png;base64,aGVsbG8="
  }, bucket);
  assert.equal(wrongParent.response.status, 409);
  assert.equal(wrongParent.data.code, "UNTRUSTED_PARENT_ASSET");
});

test("derived scene image is stored with explicit unverified lineage and can be hash-verified", async () => {
  const bucket = new MemoryR2();
  const upload = await post({ mode: "identity_upload", characterId: "LEO", image: "data:image/png;base64,aGVsbG8=" }, bucket);
  await post({
    mode: "identity_approve", characterId: "LEO", assetId: upload.data.assetId,
    expectedCurrentVersion: null, confirmation: "APPROVE_CANONICAL_IDENTITY"
  }, bucket);
  const canonical = (await post({ mode: "identity_manifest" }, bucket)).data.characters.LEO;
  const derived = await post({
    mode: "identity_derived_register", characterId: "LEO",
    canonicalPackVersion: canonical.packVersion, canonicalSha256: canonical.sha256,
    parentAssetId: canonical.assetId, provider: "test-provider", model: "test-model",
    providerJobId: "job-123", image: "data:image/png;base64,d29ybGQ="
  }, bucket);
  assert.equal(derived.response.status, 201);
  assert.equal(derived.data.lineage.status, "UNVERIFIED_DERIVATION");
  assert.equal(derived.data.lineage.parentAssetId, canonical.assetId);
  assert.equal(derived.data.lineage.assetId.startsWith("identity/derived/LEO/"), true);
  const preview = await post({ mode: "identity_asset_get", assetId: derived.data.lineage.assetId }, bucket);
  assert.equal(preview.response.status, 200);
  assert.equal(preview.data.sha256, derived.data.lineage.sha256);
  const lineageObject = await bucket.get("identity/lineage/LEO/" + derived.data.lineage.sha256 + ".json");
  assert.ok(lineageObject);
  const lineage = await lineageObject.json();
  assert.equal(lineage.verification.includes("not been independently attested"), true);
});


test("video jobs reject browser images and require an approved private canonical identity", async () => {
  const bucket = new MemoryR2();
  const rejected = await post({
    mode: "video", characterId: "LUNA",
    image: "data:image/png;base64,aGVsbG8=",
    prompt: "LUNA smiles naturally at the camera."
  }, bucket);
  assert.equal(rejected.response.status, 409);
  assert.equal(rejected.data.code, "CANONICAL_IDENTITY_MISSING");
});


test("video sends the exact approved canonical bytes to Wan and forwards the HF quota token", async () => {
  const bucket = new MemoryR2();
  const upload = await post({ mode: "identity_upload", characterId: "LUNA", image: "data:image/png;base64,aGVsbG8=" }, bucket);
  await post({
    mode: "identity_approve", characterId: "LUNA", assetId: upload.data.assetId,
    expectedCurrentVersion: null, confirmation: "APPROVE_CANONICAL_IDENTITY"
  }, bucket);

  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    calls.push({ url, headers: new Headers(init.headers || {}) });
    if (url.endsWith("/gradio_api/upload")) {
      const form = init.body;
      const file = form.get("files");
      assert.deepEqual(new Uint8Array(await file.arrayBuffer()), new TextEncoder().encode("hello"));
      return new Response(JSON.stringify(["/tmp/gradio/luna-reference.png"]), { status: 200 });
    }
    if (url.endsWith("/gradio_api/call/generate_video")) {
      const payload = JSON.parse(init.body);
      assert.equal(payload.data[0].path, "/tmp/gradio/luna-reference.png");
      assert.equal(payload.data[1], "LUNA smiles naturally at the camera.");
      return new Response(JSON.stringify({ event_id: "wan-test-job" }), { status: 200 });
    }
    if (url.endsWith("/gradio_api/call/generate_video/wan-test-job")) {
      return new Response('event: complete\ndata: [{"url":"https://zerogpu-aoti-wan2-2-fp8da-aoti-faster.hf.space/file=video.mp4"}]\n\n', { status: 200 });
    }
    if (url.endsWith("/file=video.mp4")) {
      return new Response(new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]), {
        status: 200, headers: { "Content-Type": "video/mp4" }
      });
    }
    throw new Error("Unexpected Wan request: " + url);
  };

  try {
    const request = new Request("https://worker.example/", {
      method: "POST",
      headers: { Origin: "https://madahisaeid200-glitch.github.io", Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "video", characterId: "LUNA", prompt: "LUNA smiles naturally at the camera." })
    });
    const response = await worker.fetch(request, {
      LUNA_ACCESS_TOKEN: token, IDENTITY_BUCKET: bucket, HF_TOKEN: "hf-test-token"
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-LUNA-Identity-Source"), "private-r2-canonical");
    assert.equal(response.headers.get("X-LUNA-Identity-SHA256"), upload.data.sha256);
    assert.equal(calls.length, 4);
    for (const call of calls) assert.equal(call.headers.get("X-HF-Authorization"), "Bearer hf-test-token");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("video rejects a Wan error event instead of accepting its JSON as a completed video", async () => {
  const bucket = new MemoryR2();
  const upload = await post({ mode: "identity_upload", characterId: "LUNA", image: "data:image/png;base64,aGVsbG8=" }, bucket);
  await post({
    mode: "identity_approve", characterId: "LUNA", assetId: upload.data.assetId,
    expectedCurrentVersion: null, confirmation: "APPROVE_CANONICAL_IDENTITY"
  }, bucket);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/gradio_api/upload")) return new Response(JSON.stringify(["/tmp/gradio/luna-reference.png"]), { status: 200 });
    if (url.endsWith("/gradio_api/call/generate_video")) return new Response(JSON.stringify({ event_id: "wan-error-job" }), { status: 200 });
    if (url.endsWith("/gradio_api/call/generate_video/wan-error-job")) {
      return new Response('event: error\ndata: {"message":"GPU queue failed"}\n\n', { status: 200 });
    }
    throw new Error("Unexpected Wan request: " + url);
  };

  try {
    const request = new Request("https://worker.example/", {
      method: "POST",
      headers: { Origin: "https://madahisaeid200-glitch.github.io", Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "video", characterId: "LUNA", prompt: "LUNA smiles naturally." })
    });
    const response = await worker.fetch(request, { LUNA_ACCESS_TOKEN: token, IDENTITY_BUCKET: bucket });
    assert.equal(response.status, 502);
    const data = await response.json();
    assert.match(data.details, /Wan generation event failed/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("video rejects a stream without an explicit complete event", async () => {
  const bucket = new MemoryR2();
  const upload = await post({ mode: "identity_upload", characterId: "LEO", image: "data:image/png;base64,aGVsbG8=" }, bucket);
  await post({
    mode: "identity_approve", characterId: "LEO", assetId: upload.data.assetId,
    expectedCurrentVersion: null, confirmation: "APPROVE_CANONICAL_IDENTITY"
  }, bucket);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/gradio_api/upload")) return new Response(JSON.stringify(["/tmp/gradio/leo-reference.png"]), { status: 200 });
    if (url.endsWith("/gradio_api/call/generate_video")) return new Response(JSON.stringify({ event_id: "wan-progress-job" }), { status: 200 });
    if (url.endsWith("/gradio_api/call/generate_video/wan-progress-job")) {
      return new Response('event: progress\ndata: {"progress":0.9}\n\n', { status: 200 });
    }
    throw new Error("Unexpected Wan request: " + url);
  };

  try {
    const request = new Request("https://worker.example/", {
      method: "POST",
      headers: { Origin: "https://madahisaeid200-glitch.github.io", Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "video", characterId: "LEO", prompt: "LEO turns toward the camera." })
    });
    const response = await worker.fetch(request, { LUNA_ACCESS_TOKEN: token, IDENTITY_BUCKET: bucket });
    assert.equal(response.status, 502);
    const data = await response.json();
    assert.match(data.details, /without an explicit complete event/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


import { getIdentityDerivativeSize } from "../tools/identity-resize/geometry.mjs";

test("identity derivative geometry preserves aspect ratio and stays below 512px", () => {
  assert.deepEqual(getIdentityDerivativeSize(1086, 1448), { width: 382, height: 510 });
  assert.deepEqual(getIdentityDerivativeSize(1312, 1199), { width: 510, height: 466 });
  assert.deepEqual(getIdentityDerivativeSize(400, 300), { width: 400, height: 300 });
  assert.deepEqual(getIdentityDerivativeSize(1, 9000), { width: 1, height: 510 });
});

test("identity derivative geometry rejects invalid dimensions and unsafe provider limits", () => {
  assert.throws(() => getIdentityDerivativeSize(0, 100));
  assert.throws(() => getIdentityDerivativeSize(100, 100, 512), /512px limit/);
  assert.throws(() => getIdentityDerivativeSize(1.5, 100));
});
