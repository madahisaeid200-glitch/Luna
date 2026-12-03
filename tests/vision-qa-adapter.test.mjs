import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { assessSceneVisualQuality } from "../diagnostics/vision-qa-adapter.mjs";

const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const digest = createHash("sha256").update(bytes).digest("hex");
const policy = {
  enabled: true,
  consentConfirmed: true,
  externalTransferApproved: true,
  providerLicenseApproved: true,
  allowedProviderIds: ["approved-test-provider"],
  allowedModelIds: ["mock-vision-model-v1"],
  maxImageBytes: 1024
};
const goodChecks = {
  photorealism: 9,
  anatomy: 9,
  hands: 8,
  lighting: 9,
  faceNeckContinuity: 9,
  bodyProportions: 9,
  extraFaces: false,
  reflectionArtifacts: false,
  visibleDefects: []
};
const goodEvidence = () => ({
  assessmentId: "qa-fixture-001",
  model: "mock-vision-model-v1",
  sceneSha256: digest,
  decision: "PASS",
  checks: { ...goodChecks }
});
const provider = (fn = async () => goodEvidence()) => ({ analyzeImage: fn });
const options = (overrides = {}) => ({
  policy,
  provider: provider(),
  providerId: "approved-test-provider",
  ...overrides
});
const input = (overrides = {}) => ({
  imageBytes: bytes,
  mimeType: "image/png",
  expectedSha256: digest,
  ...overrides
});

test("disabled adapter fails closed without calling provider", async () => {
  let calls = 0;
  const result = await assessSceneVisualQuality(input(), options({
    policy: { ...policy, enabled: false },
    provider: provider(async () => { calls++; return goodEvidence(); })
  }));
  assert.equal(result.code, "VISION_QA_DISABLED");
  assert.equal(result.providerCalled, false);
  assert.equal(calls, 0);
});

test("missing consent, transfer approval, or license blocks provider calls", async () => {
  for (const patch of [
    { consentConfirmed: false },
    { externalTransferApproved: false },
    { providerLicenseApproved: false }
  ]) {
    let calls = 0;
    const result = await assessSceneVisualQuality(input(), options({
      policy: { ...policy, ...patch },
      provider: provider(async () => { calls++; return goodEvidence(); })
    }));
    assert.equal(result.accepted, false);
    assert.equal(result.providerCalled, false);
    assert.equal(calls, 0);
  }
});

test("unknown provider, missing adapter, malformed bytes and unsupported MIME fail closed", async () => {
  assert.equal((await assessSceneVisualQuality(input(), options({ providerId: "unknown" }))).code,
    "VISION_PROVIDER_NOT_ALLOWLISTED");
  assert.equal((await assessSceneVisualQuality(input(), options({ provider: null }))).code,
    "VISION_PROVIDER_ADAPTER_UNAVAILABLE");
  assert.equal((await assessSceneVisualQuality(input({ imageBytes: [] }), options())).code,
    "IMAGE_BYTES_INVALID");
  assert.equal((await assessSceneVisualQuality(input({ mimeType: "image/gif" }), options())).code,
    "IMAGE_MIME_TYPE_UNSUPPORTED");
});

test("rejects MIME labels that do not match the binary image signature", async () => {
  let calls = 0;
  const opts = options({ provider: provider(async () => { calls++; return goodEvidence(); }) });
  const result = await assessSceneVisualQuality(input({ mimeType: "image/jpeg" }), opts);
  assert.equal(result.code, "IMAGE_SIGNATURE_MISMATCH");
  assert.equal(result.providerCalled, false);
  assert.equal(calls, 0);
});

test("rejects WebP headers whose RIFF length disagrees with the payload", async () => {
  const malformedWebp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x20, 0x00, 0x00, 0x00,
    0x57, 0x45, 0x42, 0x50
  ]);
  let calls = 0;
  const result = await assessSceneVisualQuality(input({
    imageBytes: malformedWebp,
    mimeType: "image/webp",
    expectedSha256: undefined
  }), options({
    provider: provider(async () => { calls++; return goodEvidence(); })
  }));
  assert.equal(result.code, "IMAGE_SIGNATURE_MISMATCH");
  assert.equal(result.providerCalled, false);
  assert.equal(calls, 0);
});

test("digest mismatch and oversize image fail before provider call", async () => {
  let calls = 0;
  const opts = options({ provider: provider(async () => { calls++; return goodEvidence(); }) });
  assert.equal((await assessSceneVisualQuality(input({ expectedSha256: "f".repeat(64) }), opts)).code,
    "IMAGE_DIGEST_MISMATCH");
  assert.equal((await assessSceneVisualQuality(input({
    imageBytes: new Uint8Array([...bytes, ...new Uint8Array(1025 - bytes.length)]), expectedSha256: undefined
  }), opts)).code, "IMAGE_SIZE_LIMIT_EXCEEDED");
  assert.equal(calls, 0);
});


test("missing or unapproved provider model fails closed", async () => {
  const missingAllowlist = await assessSceneVisualQuality(input(), options({
    policy: { ...policy, allowedModelIds: [] }
  }));
  assert.equal(missingAllowlist.code, "VISION_MODEL_ALLOWLIST_INVALID");
  assert.equal(missingAllowlist.providerCalled, false);

  const unapprovedModel = await assessSceneVisualQuality(input(), options({
    provider: provider(async () => ({
      ...goodEvidence(),
      model: "unapproved-vision-model-v9"
    }))
  }));
  assert.equal(unapprovedModel.code, "VISION_PROVIDER_MODEL_NOT_ALLOWLISTED");
  assert.equal(unapprovedModel.providerCalled, true);
  assert.equal(unapprovedModel.generationAuthorized, false);
});

test("valid scene QA returns evidence but never verifies identity or authorizes generation", async () => {
  let calls = 0;
  let received;
  const result = await assessSceneVisualQuality(input(), options({
    provider: provider(async payload => {
      calls++;
      received = payload;
      return goodEvidence();
    })
  }));
  assert.equal(calls, 1);
  assert.equal(received.purpose, "SCENE_VISUAL_QUALITY_ONLY");
  assert.equal(received.sceneSha256, digest);
  assert.equal(result.accepted, true);
  assert.equal(result.identityVerified, false);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
  assert.equal(result.providerCalled, true);
});

test("malformed evidence, digest mismatch, low scores and detected defects fail closed", async () => {
  const malformed = await assessSceneVisualQuality(input(), options({
    provider: provider(async () => ({ ...goodEvidence(), sceneSha256: "0".repeat(64) }))
  }));
  assert.equal(malformed.code, "VISION_PROVIDER_EVIDENCE_INVALID");

  const low = await assessSceneVisualQuality(input(), options({
    provider: provider(async () => ({
      ...goodEvidence(), checks: { ...goodChecks, hands: 7.99 }
    }))
  }));
  assert.equal(low.code, "VISION_QA_SCORE_BELOW_THRESHOLD");
  assert.equal(low.check, "hands");

  const defect = await assessSceneVisualQuality(input(), options({
    provider: provider(async () => ({
      ...goodEvidence(), checks: { ...goodChecks, reflectionArtifacts: true }
    }))
  }));
  assert.equal(defect.code, "VISION_QA_DEFECTS_DETECTED");
});

test("provider exception and timeout fail closed", async () => {
  const thrown = await assessSceneVisualQuality(input(), options({
    provider: provider(async () => { throw new Error("offline fixture failure"); })
  }));
  assert.equal(thrown.code, "VISION_PROVIDER_ERROR");
  assert.equal(thrown.generationAuthorized, false);

  const timeout = await assessSceneVisualQuality(input(), options({
    timeoutMs: 5,
    provider: provider(() => new Promise(() => {}))
  }));
  assert.equal(timeout.code, "VISION_PROVIDER_TIMEOUT");
  assert.equal(timeout.generationAuthorized, false);
});


test("provider receives a defensive image-byte copy", async () => {
  const original = Uint8Array.from(bytes);
  const originalDigest = createHash("sha256").update(original).digest("hex");
  let received;
  const result = await assessSceneVisualQuality(input({
    imageBytes: original,
    expectedSha256: originalDigest
  }), options({
    provider: provider(async payload => {
      received = payload.imageBytes;
      assert.notEqual(received, original);
      received[0] = 255;
      return {
        ...goodEvidence(),
        sceneSha256: originalDigest
      };
    })
  }));
  assert.equal(result.accepted, true);
  assert.deepEqual(Array.from(original), Array.from(bytes));
});

test("provider timeout aborts the provider signal", async () => {
  let signal;
  const result = await assessSceneVisualQuality(input(), options({
    timeoutMs: 5,
    provider: provider(payload => {
      signal = payload.signal;
      return new Promise(() => {});
    })
  }));
  assert.equal(result.code, "VISION_PROVIDER_TIMEOUT");
  assert.equal(signal instanceof AbortSignal, true);
  assert.equal(signal.aborted, true);
  assert.equal(result.providerCalled, true);
  assert.equal(result.generationAuthorized, false);
});


console.log("PASS: visual QA adapter is disabled by default and requires explicit consent, transfer and license approvals.");
console.log("PASS: provider allowlist, image size, MIME and SHA-256 are checked before provider invocation.");
console.log("PASS: visual-quality evidence is separate from identity verification and never authorizes generation.");
console.log("PASS: malformed, low-quality, defective, failed and timed-out provider results fail closed.");
