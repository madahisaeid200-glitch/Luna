import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

// Import the exact Worker source as an ES module without changing its production format.
const source = await readFile(new URL("../worker.js", import.meta.url), "utf8");
const { default: worker } = await import(
  "data:text/javascript;base64," + Buffer.from(source, "utf8").toString("base64")
);

const token = "preview-test-token";
const referenceBytes = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==", "base64"));
const digest = createHash("sha256").update(referenceBytes).digest("hex");
const registry = {
  schema_version: 1,
  revision: 1,
  candidates: [{
    character_id: "LEO",
    candidate_id: "LEO-APPROVED-TEST",
    sha256: digest,
    asset_key: `characters/LEO/LEO-APPROVED-TEST/${digest}.png`,
    status: "APPROVED",
    approval_record_id: "APPROVAL-TEST-001",
    source_lineage_id: "LINEAGE-TEST-001"
  }, {
    character_id: "LEO",
    candidate_id: "LEO-SOURCE-TEST",
    sha256: "b".repeat(64),
    status: "EXPERIMENTAL",
    approval_record_id: null,
    source_lineage_id: null
  }],
  approvals: [{
    approval_record_id: "APPROVAL-TEST-001",
    status: "APPROVED",
    character_id: "LEO",
    candidate_id: "LEO-APPROVED-TEST",
    sha256: digest,
    approved_by: "explicit-test-approval",
    approved_at: "2026-11-30T12:00:00.000Z"
  }],
  lineage: [{
    lineage_id: "LINEAGE-TEST-001",
    character_id: "LEO",
    candidate_id: "LEO-APPROVED-TEST",
    operation: "source_linked_edit",
    parent_candidate_id: "LEO-SOURCE-TEST",
    parent_sha256: "b".repeat(64)
  }]
};

let aiCalls = 0;
let outboundCalls = 0;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (...args) => {
  outboundCalls++;
  throw new Error("Unexpected outbound provider/network call in visual-generation lock test");
};

const env = {
  LUNA_ACCESS_TOKEN: token,
  LUNA_CHARACTER_REFERENCE_REGISTRY: {
    get: async key => key === "registry:v1" ? JSON.stringify(registry) : null
  },
  LUNA_REFERENCE_ASSETS: {
    get: async key => key === `characters/LEO/LEO-APPROVED-TEST/${digest}.png` ? ({ size: referenceBytes.byteLength, customMetadata: { sha256: digest }, arrayBuffer: async () => referenceBytes.buffer.slice(referenceBytes.byteOffset, referenceBytes.byteOffset + referenceBytes.byteLength) }) : null
  },
  AI: {
    run: async () => {
      aiCalls++;
      throw new Error("Unexpected Workers AI invocation in visual-generation lock test");
    }
  }
};

async function post(body, authorization = "Bearer " + token) {
  return worker.fetch(new Request("https://luna-preview.invalid/", {
    method: "POST",
    headers: {
      "Origin": "https://madahisaeid200-glitch.github.io",
      "Authorization": authorization,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  }), env);
}

try {
  const cases = [
    { mode: "image_edit", operation: "source_linked_edit" },
    { mode: "image", operation: "text_to_image" },
    { mode: "video", operation: "image_to_video" }
  ];

  for (const item of cases) {
    const response = await post({
      mode: item.mode,
      characterId: "LEO",
      candidateId: "LEO-APPROVED-TEST",
      referenceSha256: digest,
      approvalRecordId: "APPROVAL-TEST-001",
      sourceLineageId: "LINEAGE-TEST-001"
    });
    const body = await response.json();
    assert.equal(response.status, 423, item.mode + " must remain locked");
    assert.equal(body.code, "GENERATION_BUDGET_AUTHORIZATION_REQUIRED");
    assert.equal(body.operation, item.operation);
    assert.equal(body.referenceVerified, true);
    assert.equal(body.generationStarted, false);
    assert.equal(body.retryable, false);
  }

  const unauthorized = await post({ mode: "image" }, "Bearer wrong-token");
  assert.equal(unauthorized.status, 401, "invalid access token must be rejected before visual routing");

  const unregisteredEnv = { ...env, LUNA_CHARACTER_REFERENCE_REGISTRY: undefined };
  const unregistered = await worker.fetch(new Request("https://luna-preview.invalid/", {
    method: "POST",
    headers: {
      "Origin": "https://madahisaeid200-glitch.github.io",
      "Authorization": "Bearer " + token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ mode: "image", characterId: "LEO" })
  }), unregisteredEnv);
  const unregisteredBody = await unregistered.json();
  assert.equal(unregistered.status, 423);
  assert.equal(unregisteredBody.code, "CHARACTER_REFERENCE_REGISTRY_NOT_CONFIGURED");
  assert.equal(unregisteredBody.generationStarted, false);

  assert.equal(aiCalls, 0, "no Workers AI calls may occur while the visual gate is locked");
  assert.equal(outboundCalls, 0, "no external provider/network calls may occur while the visual gate is locked");

  console.log("WORKER_VISUAL_GENERATION_LOCK: PASS (source edit, text-to-image, image-to-video, valid reference, invalid token, missing registry)");
  console.log("NO PROVIDER CALLS: PASS (Workers AI=0, outbound fetch=0).");
} finally {
  globalThis.fetch = originalFetch;
}
