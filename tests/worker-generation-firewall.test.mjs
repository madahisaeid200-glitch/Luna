import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

// Import the real Worker module as ESM without changing the repository's module mode.
const workerSource = await readFile(new URL("../worker.js", import.meta.url), "utf8");
const workerModuleUrl = "data:text/javascript;base64," + Buffer.from(workerSource).toString("base64");
const { default: worker } = await import(workerModuleUrl);

const allowedOrigin = "https://madahisaeid200-glitch.github.io";

async function postMode(mode, env, extra = {}) {
  const request = new Request("https://luna-worker-test.invalid/", {
    method: "POST",
    headers: {
      Origin: allowedOrigin,
      Authorization: "Bearer offline-test-token",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ mode, ...extra })
  });
  return worker.fetch(request, env);
}

test("image, image_edit, and video are rejected before any provider call while the cost firewall is closed", async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  let aiCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    throw new Error("A provider request must never run in this offline test.");
  };

  try {
    const env = {
      LUNA_ACCESS_TOKEN: "offline-test-token",
      AI: { run: async () => { aiCalls++; throw new Error("Workers AI must not run."); } }
    };

    for (const mode of ["image", "image_edit", "video"]) {
      const response = await postMode(mode, env);
      const body = await response.json();
      assert.equal(response.status, 409, mode + " must be rejected");
      assert.equal(body.code, "IMAGE_GENERATION_DISABLED_BY_COST_FIREWALL");
      assert.equal(body.generationEnabled, false);
      assert.equal(body.noProviderRequestStarted, true);
    }

    assert.equal(fetchCalls, 0, "No external provider fetch may occur");
    assert.equal(aiCalls, 0, "Workers AI must not be invoked");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("video remains blocked even when the owner cost window is open and browser QA claims are forged", async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  let aiCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    throw new Error("Wan/provider fetch must never run in this offline test.");
  };

  try {
    const env = {
      LUNA_ACCESS_TOKEN: "offline-test-token",
      LUNA_IMAGE_GENERATION_ENABLED: "true",
      AI: { run: async () => { aiCalls++; throw new Error("Workers AI must not run."); } }
    };
    const response = await postMode("video", env, {
      qaPassed: true,
      identityPassed: true,
      TRUSTED_SCENE_QA: true,
      identityVerified: true,
      generationAuthorized: true,
      image: "data:image/png;base64,ZmFrZQ==",
      prompt: "Offline test only"
    });
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.code, "SERVER_SCENE_QA_NOT_AVAILABLE");
    assert.equal(body.generationEnabled, false);
    assert.equal(body.noProviderRequestStarted, true);
    assert.equal(body.identityVerified, false);
    assert.equal(body.generationAuthorized, false);
    assert.equal(fetchCalls, 0, "Wan or another external provider must not be contacted");
    assert.equal(aiCalls, 0, "Workers AI must not be invoked");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("episode QA fails closed and ignores forged client evidence until private storage is configured", async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  let aiCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    throw new Error("No QA provider or storage request may run in this offline test.");
  };

  try {
    const env = {
      LUNA_ACCESS_TOKEN: "offline-test-token",
      AI: { run: async () => { aiCalls++; throw new Error("Workers AI must not run."); } }
    };
    const response = await postMode("episode_qa", env, {
      episodeId: "episode-forged",
      sceneId: "scene-forged",
      sceneAssetId: "client-selected-key",
      anchors: { LUNA: "unapproved", LEO: "unapproved" },
      TRUSTED_SCENE_QA: true,
      SCENE_VISUAL_QA_ACCEPTED: true,
      provider: "client-provider",
      sha256: "a".repeat(64),
      ownerReview: { approved: true },
      identityVerified: true,
      generationAuthorized: true
    });
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.code, "SCENE_QA_STORAGE_NOT_CONFIGURED");
    assert.equal(body.status, "REVIEW");
    assert.equal(body.identityVerified, false);
    assert.equal(body.biometricRecognitionPerformed, false);
    assert.equal(body.generationAuthorized, false);
    assert.equal(body.generationStarted, false);
    assert.equal(body.noProviderRequestStarted, true);
    assert.equal(fetchCalls, 0, "No external QA provider or storage call may occur");
    assert.equal(aiCalls, 0, "Workers AI must not be invoked");
    assert.equal(Object.hasOwn(body, "sha256"), false, "Client digests must never be echoed as server evidence");
    for (const key of ["episodeId", "sceneId", "sceneAssetId", "anchors", "ownerReview", "provider"]) {
      assert.equal(Object.hasOwn(body, key), false, "Client-supplied " + key + " must never be echoed as trusted evidence");
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("read-only diagnostics remain available while image and video generation are closed", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (input, init = {}) => {
    requests.push({ url: String(input), method: init.method || "GET" });
    return new Response(JSON.stringify({ named_endpoints: { "/generate_video": {} } }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  };

  try {
    const env = { LUNA_ACCESS_TOKEN: "offline-test-token" };

    const ping = await postMode("ping", env);
    assert.equal(ping.status, 200, "Authenticated ping must remain available");
    assert.equal((await ping.json()).ok, true);

    const imagePing = await postMode("image_ping", env, {
      image: "data:image/png;base64,ZmFrZQ=="
    });
    assert.equal(imagePing.status, 200, "Image transport diagnostics must remain available");
    assert.equal((await imagePing.json()).ok, true);

    const videoHealth = await postMode("video_health", env);
    assert.equal(videoHealth.status, 200, "Read-only video metadata health must remain available");
    assert.equal((await videoHealth.json()).endpointAvailable, true);
    assert.deepEqual(requests, [{
      url: "https://zerogpu-aoti-wan2-2-fp8da-aoti-faster.hf.space/gradio_api/info",
      method: "GET"
    }], "Video health may read endpoint metadata only; it must never submit a generation job");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

