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
