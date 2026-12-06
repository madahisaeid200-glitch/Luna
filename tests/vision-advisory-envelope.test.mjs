import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAdvisoryVisionAnalysis } from "../diagnostics/vision-advisory-envelope.mjs";

test("normalizes model prose as advisory only and preserves provider provenance", () => {
  const result = buildAdvisoryVisionAnalysis({
    analysis: "  Face and lighting look plausible.  ",
    provider: "murakumo",
    model: "qwen3-vl-2b-instruct"
  });
  assert.equal(result.ok, true);
  assert.equal(result.schemaVersion, "luna-vision-advisory-v1");
  assert.equal(result.assessmentType, "ADVISORY_IMAGE_REVIEW");
  assert.equal(result.analysis, "Face and lighting look plausible.");
  assert.equal(result.providerTrust, "UNVERIFIED");
  assert.equal(result.evidenceProvenance, "THIRD_PARTY_MODEL_TEXT_ONLY");
  assert.equal(result.humanReviewRequired, true);
  assert.equal(result.identityVerified, false);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
});

test("rejects missing analysis provenance", () => {
  assert.deepEqual(buildAdvisoryVisionAnalysis({ analysis: "ok", provider: "x" }), {
    ok: false,
    code: "VISION_ADVISORY_INPUT_INVALID"
  });
});

test("bounds untrusted model text and fallback diagnostics", () => {
  const result = buildAdvisoryVisionAnalysis({
    analysis: "a".repeat(6000),
    provider: "p".repeat(100),
    model: "m".repeat(200),
    fallbackUsed: true,
    fallbackReason: "e".repeat(400)
  });
  assert.equal(result.analysis.length, 5000);
  assert.equal(result.provider.length, 80);
  assert.equal(result.model.length, 160);
  assert.equal(result.fallbackReason.length, 260);
  assert.equal(result.fallbackUsed, true);
  assert.equal(result.generationAuthorized, false);
});
