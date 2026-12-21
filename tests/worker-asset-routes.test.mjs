import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../worker.js";

const origin = "https://madahisaeid200-glitch.github.io";
const token = "test-producer-token";
const ownerToken = "test-separate-owner-token";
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
      Authorization: "Bearer " + requestToken,
      "X-LUNA-Owner-Token": "Bearer " + ownerToken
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

test("health and ping diagnostics report private asset binding presence without exposing values", async () => {
  const healthWithoutAssets = await worker.fetch(new Request("https://luna-worker.test/"), {
    LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken
  });
  const healthWithoutAssetsBody = await healthWithoutAssets.json();
  assert.equal(healthWithoutAssetsBody.assetsConfigured, false);
  assert.equal(Object.hasOwn(healthWithoutAssetsBody, "LUNA_ASSETS"), false);

  const healthWithAssets = await worker.fetch(new Request("https://luna-worker.test/"), {
    LUNA_ACCESS_TOKEN: token,
    LUNA_ASSETS: memoryBucket()
  });
  assert.equal((await healthWithAssets.json()).assetsConfigured, true);

  const ping = await worker.fetch(post({ mode: "ping" }), {
    LUNA_ACCESS_TOKEN: token,
    LUNA_ASSETS: memoryBucket()
  });
  assert.equal(ping.status, 200);
  const pingBody = await ping.json();
  assert.equal(pingBody.assetsConfigured, true);
  assert.match(pingBody.message, /R2 write\/read has not been verified/);
});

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
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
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
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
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
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(spoofed.status, 400);
  assert.equal(bucket.objects.size, 0);

  const invalidEpisode = await worker.fetch(post({
    mode: "asset_put",
    episodeId: "../escape",
    image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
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
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: failingBucket });
  assert.equal(response.status, 502);
  const payload = await response.json();
  assert.equal(payload.code, "ASSET_STORE_READ_FAILED");
  assert.equal(payload.error.includes("private bucket internal diagnostic"), false);
});

test("asset routes reject invalid owner credentials before storage access", async () => {
  const bucket = memoryBucket();
  const response = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-route-04", image: pngDataUrl
  }, "wrong-token"), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(response.status, 401);
  assert.equal(bucket.objects.size, 0);
});


const ownerReviewChecks = {
  faceAppearanceReviewed: true,
  hairAndStyleReviewed: true,
  neckAndBodyContinuityReviewed: true,
  bodyProportionsReviewed: true,
  handsAndAnatomyReviewed: true,
  lightingAndImageQualityReviewed: true,
  characterDistinctnessReviewed: true
};

test("owner can approve and retrieve an immutable LUNA anchor bound to verified asset bytes", async () => {
  const bucket = memoryBucket();
  const upload = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-anchor-01", image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(upload.status, 200);
  const manifest = (await upload.json()).manifest;

  const approved = await worker.fetch(post({
    mode: "character_anchor_approve",
    character: "LUNA",
    decision: "APPROVE",
    storageKey: manifest.storageKey,
    checks: ownerReviewChecks
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(approved.status, 200);
  const approval = (await approved.json()).approval;
  assert.equal(approval.status, "APPROVED");
  assert.equal(approval.character, "LUNA");
  assert.equal(approval.sha256, manifest.sha256);
  assert.equal(approval.identityVerified, false);
  assert.equal(approval.biometricRecognitionPerformed, false);
  assert.equal(approval.humanReviewRequired, true);
  assert.equal(approval.generationAuthorized, false);
  assert.equal(approval.generationStarted, false);

  const restored = await worker.fetch(post({
    mode: "character_anchor_get",
    character: "LUNA",
    approvalId: approval.approvalId
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(restored.status, 200);
  const verified = (await restored.json()).approval;
  assert.equal(verified.approvalId, approval.approvalId);
  assert.equal(verified.storageKey, manifest.storageKey);
  assert.deepEqual(verified.checks, {
    faceAppearanceReviewed: true,
    hairAndStyleReviewed: true,
    neckAndBodyContinuityReviewed: true,
    bodyProportionsReviewed: true,
    handsAndAnatomyReviewed: true,
    lightingAndImageQualityReviewed: true,
    characterDistinctnessReviewed: true
  });
  assert.equal(verified.identityVerified, false);
  assert.equal(verified.biometricRecognitionPerformed, false);
  assert.equal(verified.humanReviewRequired, true);
  assert.equal(verified.generationAuthorized, false);
});

test("character anchor routes require owner authentication before touching R2", async () => {
  let reads = 0;
  let writes = 0;
  const bucket = {
    async get() { reads++; return null; },
    async put() { writes++; return { key: "unexpected" }; }
  };
  const response = await worker.fetch(post({
    mode: "character_anchor_approve",
    character: "LEO",
    decision: "APPROVE",
    storageKey: "episodes/e/assets/a/" + "a".repeat(64),
    checks: ownerReviewChecks
  }, "wrong-token"), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(response.status, 401);
  assert.equal(reads, 0);
  assert.equal(writes, 0);
});

test("character anchor approval rejects incomplete checklist and missing R2 configuration", async () => {
  const noBucket = await worker.fetch(post({
    mode: "character_anchor_approve", character: "LEO", decision: "APPROVE"
  }), { LUNA_ACCESS_TOKEN: token });
  assert.equal(noBucket.status, 503);

  const bucket = memoryBucket();
  const upload = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-anchor-02", image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  const manifest = (await upload.json()).manifest;
  const incomplete = await worker.fetch(post({
    mode: "character_anchor_approve",
    character: "LEO",
    decision: "APPROVE",
    storageKey: manifest.storageKey,
    checks: { ...ownerReviewChecks, handsAndAnatomyReviewed: false }
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(incomplete.status, 400);
  assert.equal((await incomplete.json()).code, "CHARACTER_ANCHOR_REVIEW_CHECKLIST_INCOMPLETE");
  assert.equal(bucket.objects.size, 2);
});

test("character anchor approval rejects extra, missing and non-object checklist fields", async () => {
  const bucket = memoryBucket();
  const upload = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-anchor-checklist-01", image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(upload.status, 200);
  const manifest = (await upload.json()).manifest;

  const malformedChecklists = [
    { ...ownerReviewChecks, unreviewedVisualClaim: true },
    Object.fromEntries(Object.entries(ownerReviewChecks).filter(([key]) => key !== "handsAndAnatomyReviewed")),
    [true, true, true, true, true, true, true]
  ];
  for (const checks of malformedChecklists) {
    const response = await worker.fetch(post({
      mode: "character_anchor_approve",
      character: "LUNA",
      decision: "APPROVE",
      storageKey: manifest.storageKey,
      checks
    }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "CHARACTER_ANCHOR_REVIEW_CHECKLIST_INCOMPLETE");
  }
  assert.equal(bucket.objects.size, 2, "invalid checklists must not persist approval records");
});

test("persisted character anchor rejects checklist schema drift", async () => {
  const bucket = memoryBucket();
  const upload = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-anchor-checklist-02", image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  const manifest = (await upload.json()).manifest;
  const approved = await worker.fetch(post({
    mode: "character_anchor_approve",
    character: "LEO",
    decision: "APPROVE",
    storageKey: manifest.storageKey,
    checks: ownerReviewChecks
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(approved.status, 200);
  const approval = (await approved.json()).approval;
  const key = "character-anchors/LEO/" + approval.approvalId + ".approval.json";
  const stored = JSON.parse(await bucket.objects.get(key).text());
  stored.checks.unreviewedVisualClaim = true;
  await bucket.put(key, JSON.stringify(stored));

  const restored = await worker.fetch(post({
    mode: "character_anchor_get", character: "LEO", approvalId: approval.approvalId
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(restored.status, 409);
  assert.equal((await restored.json()).code, "CHARACTER_ANCHOR_APPROVAL_RECORD_INVALID");
});

test("persisted character anchor records are rejected after tampering", async () => {
  const bucket = memoryBucket();
  const upload = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-anchor-03", image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  const manifest = (await upload.json()).manifest;
  const approved = await worker.fetch(post({
    mode: "character_anchor_approve",
    character: "LEO",
    decision: "APPROVE",
    storageKey: manifest.storageKey,
    checks: ownerReviewChecks
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  const approval = (await approved.json()).approval;
  const key = "character-anchors/LEO/" + approval.approvalId + ".approval.json";
  const stored = JSON.parse(await bucket.objects.get(key).text());
  stored.generationAuthorized = true;
  await bucket.put(key, JSON.stringify(stored));

  const restored = await worker.fetch(post({
    mode: "character_anchor_get", character: "LEO", approvalId: approval.approvalId
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(restored.status, 409);
  assert.equal((await restored.json()).code, "CHARACTER_ANCHOR_APPROVAL_RECORD_INVALID");
});


test("approved character anchor is invalidated when the stored reference bytes change", async () => {
  const bucket = memoryBucket();
  const upload = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-anchor-integrity-01", image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(upload.status, 200);
  const manifest = (await upload.json()).manifest;

  const approved = await worker.fetch(post({
    mode: "character_anchor_approve",
    character: "LUNA",
    decision: "APPROVE",
    storageKey: manifest.storageKey,
    checks: ownerReviewChecks
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(approved.status, 200);
  const approval = (await approved.json()).approval;

  // Preserve the PNG signature and byte length while altering one content byte.
  const alteredBytes = png.slice();
  alteredBytes[11] ^= 0x01;
  await bucket.put(manifest.storageKey, alteredBytes);

  const restored = await worker.fetch(post({
    mode: "character_anchor_get",
    character: "LUNA",
    approvalId: approval.approvalId
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(restored.status, 409);
  assert.equal((await restored.json()).code, "CHARACTER_ANCHOR_ASSET_BINDING_MISMATCH");
});

test("LEO anchor remains character-scoped and does not unlock video generation", async () => {
  const bucket = memoryBucket();
  const upload = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-anchor-04", image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(upload.status, 200);
  const manifest = (await upload.json()).manifest;

  const approved = await worker.fetch(post({
    mode: "character_anchor_approve",
    character: "LEO",
    decision: "APPROVE",
    storageKey: manifest.storageKey,
    checks: ownerReviewChecks
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(approved.status, 200);
  const approval = (await approved.json()).approval;

  const wrongCharacterLookup = await worker.fetch(post({
    mode: "character_anchor_get",
    character: "LUNA",
    approvalId: approval.approvalId
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(wrongCharacterLookup.status, 404);

  const leoLookup = await worker.fetch(post({
    mode: "character_anchor_get",
    character: "LEO",
    approvalId: approval.approvalId
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(leoLookup.status, 200);
  assert.equal((await leoLookup.json()).approval.character, "LEO");

  const video = await worker.fetch(post({
    mode: "video",
    episodeId: "episode-anchor-04",
    image: pngDataUrl,
    prompt: "A harmless test scene"
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(video.status, 503);
  const firewall = await video.json();
  assert.equal(firewall.code, "SERVER_SCENE_QA_NOT_AVAILABLE");
  assert.equal(firewall.generationEnabled, false);
  assert.equal(firewall.noProviderRequestStarted, true);
  assert.equal(firewall.generationAuthorized, false);
  assert.equal(firewall.generationStarted, false);

  // Even with the cost window explicitly opened, server QA remains fail-closed.
  const qaLocked = await worker.fetch(post({
    mode: "video",
    episodeId: "episode-anchor-04",
    image: pngDataUrl,
    prompt: "A harmless test scene"
  }), {
    LUNA_ACCESS_TOKEN: token,
    LUNA_OWNER_TOKEN: ownerToken,
    LUNA_ASSETS: bucket,
    LUNA_IMAGE_GENERATION_ENABLED: "true"
  });
  assert.equal(qaLocked.status, 503);
  const gate = await qaLocked.json();
  assert.equal(gate.generationAuthorized, false);
  assert.equal(gate.generationStarted, false);
  assert.equal(gate.status, "REVIEW");
});


test("character anchor routes reject identical Producer and owner credentials", async () => {
  const bucket = memoryBucket();
  const response = await worker.fetch(post({
    mode: "character_anchor_approve",
    character: "LUNA",
    decision: "APPROVE",
    storageKey: "episodes/e/assets/a/" + "a".repeat(64),
    checks: ownerReviewChecks
  }), {
    LUNA_ACCESS_TOKEN: token,
    LUNA_OWNER_TOKEN: token,
    LUNA_ASSETS: bucket
  });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "OWNER_AUTH_MISCONFIGURED");
  assert.equal(bucket.objects.size, 0);
});

test("character anchor routes require the separate owner credential even with a valid Producer token", async () => {
  const bucket = memoryBucket();
  const base = post({
    mode: "character_anchor_approve",
    character: "LUNA",
    decision: "APPROVE",
    storageKey: "episodes/e/assets/a/" + "a".repeat(64),
    checks: ownerReviewChecks
  });
  const headers = new Headers(base.headers);
  headers.set("X-LUNA-Owner-Token", "Bearer wrong-owner-token");
  const denied = await worker.fetch(new Request(base, { headers }), {
    LUNA_ACCESS_TOKEN: token,
    LUNA_OWNER_TOKEN: ownerToken,
    LUNA_ASSETS: bucket
  });
  assert.equal(denied.status, 403);
  assert.equal((await denied.json()).code, "OWNER_AUTH_REQUIRED");
  assert.equal(bucket.objects.size, 0);

  const unconfigured = await worker.fetch(post({
    mode: "character_anchor_approve",
    character: "LUNA",
    decision: "APPROVE",
    storageKey: "episodes/e/assets/a/" + "a".repeat(64),
    checks: ownerReviewChecks
  }), {
    LUNA_ACCESS_TOKEN: token,
    LUNA_ASSETS: bucket
  });
  assert.equal(unconfigured.status, 503);
  assert.equal((await unconfigured.json()).code, "OWNER_AUTH_NOT_CONFIGURED");
  assert.equal(bucket.objects.size, 0);
});

test("persisted character anchor rejects approval sidecar text/metadata size disagreement", async () => {
  const bucket = memoryBucket();
  const upload = await worker.fetch(post({
    mode: "asset_put", episodeId: "episode-anchor-sidecar-01", image: pngDataUrl
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(upload.status, 200);
  const manifest = (await upload.json()).manifest;

  const approved = await worker.fetch(post({
    mode: "character_anchor_approve",
    character: "LUNA",
    decision: "APPROVE",
    storageKey: manifest.storageKey,
    checks: ownerReviewChecks
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });
  assert.equal(approved.status, 200);
  const approval = (await approved.json()).approval;
  const key = "character-anchors/LUNA/" + approval.approvalId + ".approval.json";
  const record = bucket.objects.get(key);
  const originalText = await record.text();
  record.text = async () => originalText + " ";

  const restored = await worker.fetch(post({
    mode: "character_anchor_get",
    character: "LUNA",
    approvalId: approval.approvalId
  }), { LUNA_ACCESS_TOKEN: token, LUNA_OWNER_TOKEN: ownerToken, LUNA_ASSETS: bucket });

  assert.equal(restored.status, 409);
  assert.equal((await restored.json()).code, "CHARACTER_ANCHOR_APPROVAL_SIZE_MISMATCH");
});

test("asset retrieval rejects invalid Producer credentials before touching private storage", async () => {
  let reads = 0;
  const bucket = {
    async get() { reads++; return null; },
    async put() { throw new Error("asset retrieval must not write"); }
  };
  const response = await worker.fetch(post({
    mode: "asset_get",
    storageKey: "episodes/episode-auth-01/assets/asset-auth-01/" + "a".repeat(64)
  }, "invalid-producer-token"), {
    LUNA_ACCESS_TOKEN: token,
    LUNA_ASSETS: bucket
  });
  assert.equal(response.status, 401);
  assert.equal(reads, 0);
});

