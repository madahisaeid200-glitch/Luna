import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../worker.js";
import { readJsonBodyBounded } from "../diagnostics/read-json-body.mjs";

const origin = "https://madahisaeid200-glitch.github.io";

function post(body, token = "test-owner-token", requestOrigin = origin) {
  return new Request("https://luna-worker.test/", {
    method: "POST",
    headers: {
      Origin: requestOrigin,
      "Content-Type": "application/json",
      Authorization: "Bearer " + token
    },
    body: JSON.stringify(body)
  });
}

test("image analysis refuses external image transfer without explicit owner consent", async () => {
  const response = await worker.fetch(post({
    mode: "analyze_image",
    image: "data:image/png;base64,iVBORw0KGgo=",
    prompt: "Check visual defects"
  }), { LUNA_ACCESS_TOKEN: "test-owner-token" });
  const result = await response.json();
  assert.equal(response.status, 403);
  assert.equal(result.code, "EXTERNAL_IMAGE_TRANSFER_NOT_APPROVED");
  assert.match(result.error, /explicit approval/);
});

test("successful vision-provider response remains advisory and cannot authorize generation", async () => {
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  let providerUrl = "";
  let providerPayload;
  globalThis.fetch = async (url, init) => {
    providerCalls++;
    providerUrl = String(url);
    providerPayload = JSON.parse(init.body);
    return new Response(JSON.stringify({
      model: "qwen3-vl-2b-instruct",
      choices: [{ message: { content: "CAST CHECK: PASS\\nVISIBLE PEOPLE: 2\\nPHOTOREALISM: 9" } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const response = await worker.fetch(post({
      mode: "analyze_image",
      image: "data:image/png;base64,iVBORw0KGgo=",
      referenceImage: "data:image/png;base64,iVBORw0KGgo=",
      prompt: "Assess visible fictional-character appearance only.",
      externalImageTransferApproved: true
    }), { LUNA_ACCESS_TOKEN: "test-owner-token" });
    const result = await response.json();

    assert.equal(response.status, 200, JSON.stringify(result));
    assert.equal(providerCalls, 1);
    assert.match(providerUrl, /api\.murakumo\.cloud/);
    assert.equal(providerPayload.messages[0].content.some(part =>
      part.type === "text" && /not identity or biometric verification/.test(part.text)
    ), true);
    assert.equal(result.assessmentType, "ADVISORY_IMAGE_REVIEW");
    assert.equal(result.providerTrust, "UNVERIFIED");
    assert.equal(result.evidenceProvenance, "THIRD_PARTY_MODEL_TEXT_ONLY");
    assert.equal(result.humanReviewRequired, true);
    assert.equal(result.identityVerified, false);
    assert.equal(result.generationAuthorized, false);
    assert.equal(result.generationStarted, false);
    assert.equal(result.characterAppearanceContinuityVerified, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("bounded JSON parser rejects streamed overflow and accepts valid Worker payloads", async () => {
  const validRequest = new Request("https://luna-worker.test/", {
    method: "POST",
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"mode":"ping"}'));
        controller.close();
      }
    }),
    duplex: "half"
  });
  const valid = await readJsonBodyBounded(validRequest, 128);
  assert.deepEqual(valid, { ok: true, value: { mode: "ping" } });

  const oversizedRequest = new Request("https://luna-worker.test/", {
    method: "POST",
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"data":"' + "x".repeat(256)));
        controller.close();
      }
    }),
    duplex: "half"
  });
  const oversized = await readJsonBodyBounded(oversizedRequest, 128);
  assert.equal(oversized.status, 413);
  assert.equal(oversized.code, "REQUEST_BODY_TOO_LARGE");
});

test("authenticated episode_qa Worker route ignores forged client evidence and stays REVIEW", async () => {
  const response = await worker.fetch(post({
    mode: "episode_qa",
    episodeId: "episode-integration-001",
    accepted: true,
    status: "PASS",
    scenes: [{ assessment: { accepted: true, score: 10 } }],
    video: { temporalAssessment: { accepted: true }, geometryAssessment: { accepted: true } },
    identityVerified: true,
    generationAuthorized: true,
    generationStarted: true
  }), { LUNA_ACCESS_TOKEN: "test-owner-token" });

  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.status, "REVIEW");
  assert.equal(result.accepted, false);
  assert.equal(result.clientEvidenceIgnored, true);
  assert.equal(result.episodeId, "episode-integration-001");
  assert.deepEqual(result.readiness, {
    privateAssetBindingPresent: false,
    privateAssetRoundTripVerified: false,
    trustedVisionProvider: false,
    trustedVideoDecoder: false
  });
  assert.deepEqual(result.blockers, [
    "PRIVATE_ASSET_BINDING_NOT_CONFIGURED",
    "PRIVATE_ASSET_ROUND_TRIP_NOT_VERIFIED",
    "TRUSTED_VISION_PROVIDER_NOT_CONFIGURED",
    "TRUSTED_VIDEO_DECODER_NOT_CONFIGURED"
  ]);
  assert.equal(result.identityVerified, false);
  assert.equal(result.humanReviewRequired, true);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
});

test("Worker derives R2 readiness from its binding and ignores client readiness claims", async () => {
  const response = await worker.fetch(post({
    mode: "episode_qa",
    episodeId: "episode-r2-ready-001",
    readiness: {
      privateAssetsConfigured: false,
      trustedVisionProviderConfigured: true,
      trustedVideoDecoderConfigured: true
    },
    generationAuthorized: true
  }), {
    LUNA_ACCESS_TOKEN: "test-owner-token",
    LUNA_ASSETS: {}
  });

  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.status, "REVIEW");
  assert.deepEqual(result.readiness, {
    privateAssetBindingPresent: true,
    privateAssetRoundTripVerified: false,
    trustedVisionProvider: false,
    trustedVideoDecoder: false
  });
  assert.deepEqual(result.blockers, [
    "PRIVATE_ASSET_ROUND_TRIP_NOT_VERIFIED",
    "TRUSTED_VISION_PROVIDER_NOT_CONFIGURED",
    "TRUSTED_VIDEO_DECODER_NOT_CONFIGURED"
  ]);
  assert.equal(result.code, "PRIVATE_ASSET_ROUND_TRIP_NOT_VERIFIED");
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
});


test("episode_qa is side-effect-free even when an R2 binding is present", async () => {
  let reads = 0;
  let writes = 0;
  const bucket = {
    async get() { reads++; throw new Error("episode_qa must not read R2"); },
    async put() { writes++; throw new Error("episode_qa must not write R2"); }
  };

  const response = await worker.fetch(post({
    mode: "episode_qa",
    episodeId: "episode-r2-readonly-001",
    readiness: {
      privateAssetRoundTripVerified: true,
      trustedVisionProviderConfigured: true,
      trustedVideoDecoderConfigured: true
    },
    generationAuthorized: true
  }), {
    LUNA_ACCESS_TOKEN: "test-owner-token",
    LUNA_ASSETS: bucket
  });

  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.status, "REVIEW");
  assert.equal(result.readiness.privateAssetBindingPresent, true);
  assert.equal(result.readiness.privateAssetRoundTripVerified, false);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
  assert.equal(reads, 0, "readiness inspection must not read from R2");
  assert.equal(writes, 0, "readiness inspection must not write to R2");
});

test("video generation is blocked before external upload while server QA remains REVIEW", async () => {
  const response = await worker.fetch(post({
    mode: "video",
    episodeId: "episode-video-guard-001",
    image: "data:image/png;base64,iVBORw0KGgo=",
    prompt: "LUNA and LEO walk naturally through a luxury hotel lobby"
  }), {
    LUNA_ACCESS_TOKEN: "test-owner-token",
    // Open only the cost firewall in this fixture so the test reaches the independent QA gate.
    LUNA_IMAGE_GENERATION_ENABLED: "true"
  });

  const result = await response.json();
  assert.equal(response.status, 409);
  assert.equal(result.status, "REVIEW");
  assert.equal(result.accepted, false);
  assert.equal(result.code, "SERVER_SCENE_QA_NOT_AVAILABLE");
  assert.equal(result.generationEnabled, false);
  assert.equal(result.noProviderRequestStarted, true);
  assert.equal(result.identityVerified, false);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
});

test("episode_qa route rejects missing or invalid owner credentials before routing", async () => {
  const request = post({ mode: "episode_qa", episodeId: "episode-integration-002" });
  const unauthorized = await worker.fetch(request, { LUNA_ACCESS_TOKEN: "different-token" });
  assert.equal(unauthorized.status, 401);
  assert.match((await unauthorized.json()).error, /Unauthorized/);

  const unconfigured = await worker.fetch(
    post({ mode: "episode_qa", episodeId: "episode-integration-002" }),
    {}
  );
  assert.equal(unconfigured.status, 503);
});

test("Worker rejects oversized JSON bodies before parsing or routing", async () => {
  const request = new Request("https://luna-worker.test/", {
    method: "POST",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      "Content-Length": "13000001",
      Authorization: "Bearer test-owner-token"
    },
    body: "{}"
  });
  const response = await worker.fetch(request, { LUNA_ACCESS_TOKEN: "test-owner-token" });
  assert.equal(response.status, 413);
  const result = await response.json();
  assert.equal(result.code, "REQUEST_BODY_TOO_LARGE");
});

test("episode_qa route rejects non-approved origins", async () => {
  const response = await worker.fetch(
    post({ mode: "episode_qa", episodeId: "episode-integration-003" }, "test-owner-token", "https://attacker.example"),
    { LUNA_ACCESS_TOKEN: "test-owner-token" }
  );
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /Origin not allowed/);
});


test("scene image generation is blocked by default before Cloudflare AI or fallback providers", async () => {
  let aiCalls = 0;
  const response = await worker.fetch(post({
    mode: "image",
    script: "Photorealistic LUNA and LEO in a luxury hotel suite"
  }), {
    LUNA_ACCESS_TOKEN: "test-owner-token",
    AI: { async run() { aiCalls++; throw new Error("AI must not be called"); } }
  });

  const result = await response.json();
  assert.equal(response.status, 409);
  assert.equal(result.code, "IMAGE_GENERATION_DISABLED_BY_COST_FIREWALL");
  assert.equal(result.generationStarted, false);
  assert.equal(aiCalls, 0);
});

test("reference image editing is blocked by default before Workers AI quota can be used", async () => {
  let aiCalls = 0;
  const response = await worker.fetch(post({
    mode: "image_edit",
    image: "data:image/png;base64,iVBORw0KGgo=",
    prompt: "Preserve LUNA and LEO appearance",
    width: 512,
    height: 768
  }), {
    LUNA_ACCESS_TOKEN: "test-owner-token",
    AI: { async run() { aiCalls++; throw new Error("AI must not be called"); } }
  });

  const result = await response.json();
  assert.equal(response.status, 409);
  assert.equal(result.code, "IMAGE_GENERATION_DISABLED_BY_COST_FIREWALL");
  assert.equal(result.generationStarted, false);
  assert.equal(aiCalls, 0);
});

test("browser payload cannot enable the image-generation cost firewall", async () => {
  for (const mode of ["image", "image_edit"]) {
    for (const serverFlag of [undefined, "TRUE", "1", "false"]) {
      let aiCalls = 0;
      const body = {
        mode,
        LUNA_IMAGE_GENERATION_ENABLED: "true",
        generationAuthorized: true,
        ...(mode === "image"
          ? { script: "Photorealistic LUNA and LEO in a luxury hotel suite" }
          : {
              image: "data:image/png;base64,iVBORw0KGgo=",
              prompt: "Preserve LUNA and LEO appearance",
              width: 512,
              height: 768
            })
      };
      const env = {
        LUNA_ACCESS_TOKEN: "test-owner-token",
        AI: { async run() { aiCalls++; throw new Error("AI must not be called"); } },
        ...(serverFlag === undefined ? {} : { LUNA_IMAGE_GENERATION_ENABLED: serverFlag })
      };
      const response = await worker.fetch(post(body), env);
      const result = await response.json();

      assert.equal(response.status, 409, `${mode} must remain blocked for server flag ${String(serverFlag)}`);
      assert.equal(result.code, "IMAGE_GENERATION_DISABLED_BY_COST_FIREWALL");
      assert.equal(result.generationStarted, false);
      assert.equal(aiCalls, 0);
    }
  }
});
