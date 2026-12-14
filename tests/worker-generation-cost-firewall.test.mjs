import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

// Load the actual Worker module without changing the repository's module mode.
const workerSource = await readFile(new URL("../worker.js", import.meta.url), "utf8");
const workerModuleUrl = "data:text/javascript;base64," + Buffer.from(workerSource).toString("base64");
const { default: worker } = await import(workerModuleUrl);

const allowedOrigin = "https://madahisaeid200-glitch.github.io";

async function postMode(mode, env) {
  const request = new Request("https://luna-cost-firewall-test.invalid/", {
    method: "POST",
    headers: {
      Origin: allowedOrigin,
      Authorization: "Bearer offline-test-token",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ mode })
  });
  return worker.fetch(request, env);
}

test("image, image_edit, and video are blocked before any provider is invoked by default", async () => {
  const originalFetch = globalThis.fetch;
  let externalFetchCalls = 0;
  let workersAiCalls = 0;

  globalThis.fetch = async () => {
    externalFetchCalls++;
    throw new Error("External provider calls are forbidden in this offline test.");
  };

  try {
    const env = {
      LUNA_ACCESS_TOKEN: "offline-test-token",
      AI: {
        run: async () => {
          workersAiCalls++;
          throw new Error("Workers AI must not run while the cost firewall is closed.");
        }
      }
      // LUNA_IMAGE_GENERATION_ENABLED intentionally omitted: default must be closed.
    };

    for (const mode of ["image", "image_edit", "video"]) {
      const response = await postMode(mode, env);
      const body = await response.json();

      assert.equal(response.status, 409, mode + " must be rejected");
      assert.equal(
        body.code,
        mode === "video" ? "SERVER_SCENE_QA_NOT_AVAILABLE" : "IMAGE_GENERATION_DISABLED_BY_COST_FIREWALL"
      );
      assert.equal(body.generationEnabled, false);
      assert.equal(body.noProviderRequestStarted, true);
    }

    assert.equal(externalFetchCalls, 0, "No external image/video provider may be contacted");
    assert.equal(workersAiCalls, 0, "Workers AI must not be invoked");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("authenticated non-generation ping remains available while the firewall is closed", async () => {
  const response = await postMode("ping", {
    LUNA_ACCESS_TOKEN: "offline-test-token",
    AI: { run: async () => { throw new Error("Ping must not call Workers AI."); } }
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
});
