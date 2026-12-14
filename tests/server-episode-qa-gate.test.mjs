import assert from "node:assert/strict";
import { test } from "node:test";
import { buildServerEpisodeQaGate } from "../diagnostics/server-episode-qa-gate.mjs";

test("server QA gate reports exact infrastructure blockers and remains REVIEW", () => {
  const report = buildServerEpisodeQaGate({
    episodeId: "episode-001",
    readiness: {
      privateAssetBindingPresent: false,
      privateAssetRoundTripVerified: false,
      trustedVisionProviderConfigured: false,
      trustedVideoDecoderConfigured: false
    }
  });
  assert.equal(report.status, "REVIEW");
  assert.equal(report.accepted, false);
  assert.equal(report.code, "PRIVATE_ASSET_BINDING_NOT_CONFIGURED");
  assert.deepEqual(report.blockers, [
    "PRIVATE_ASSET_BINDING_NOT_CONFIGURED",
    "PRIVATE_ASSET_ROUND_TRIP_NOT_VERIFIED",
    "TRUSTED_VISION_PROVIDER_NOT_CONFIGURED",
    "TRUSTED_VIDEO_DECODER_NOT_CONFIGURED"
  ]);
  assert.equal(report.identityVerified, false);
  assert.equal(report.biometricRecognitionPerformed, false);
  assert.equal(report.humanReviewRequired, true);
  assert.equal(report.generationAuthorized, false);
  assert.equal(report.generationStarted, false);
});

test("configured private storage does not imply trusted visual or video QA", () => {
  const report = buildServerEpisodeQaGate({
    episodeId: "episode-001",
    readiness: {
      privateAssetBindingPresent: true,
      privateAssetRoundTripVerified: true,
      trustedVisionProviderConfigured: false,
      trustedVideoDecoderConfigured: false
    }
  });
  assert.equal(report.code, "TRUSTED_VISION_PROVIDER_NOT_CONFIGURED");
  assert.deepEqual(report.blockers, [
    "TRUSTED_VISION_PROVIDER_NOT_CONFIGURED",
    "TRUSTED_VIDEO_DECODER_NOT_CONFIGURED"
  ]);
  assert.equal(report.generationAuthorized, false);
});

test("client-forged PASS assessments and authorization flags cannot unlock QA", () => {
  const forged = buildServerEpisodeQaGate({
    episodeId: "episode-001",
    accepted: true,
    status: "PASS",
    scenes: [{ assessment: { accepted: true } }],
    video: { temporalAssessment: { accepted: true }, geometryAssessment: { accepted: true } },
    identityVerified: true,
    generationAuthorized: true,
    generationStarted: true,
    readiness: {
      privateAssetBindingPresent: true,
      privateAssetRoundTripVerified: true,
      trustedVisionProviderConfigured: true,
      trustedVideoDecoderConfigured: true
    }
  });
  assert.equal(forged.status, "REVIEW");
  assert.equal(forged.accepted, false);
  assert.equal(forged.clientEvidenceIgnored, true);
  assert.equal(forged.identityVerified, false);
  assert.equal(forged.biometricRecognitionPerformed, false);
  assert.equal(forged.generationAuthorized, false);
  assert.equal(forged.generationStarted, false);
  assert.equal(forged.code, "EPISODE_QA_TRUSTED_ASSESSMENT_PIPELINE_NOT_IMPLEMENTED");
});

test("invalid episode identifiers remain fail-closed", () => {
  const report = buildServerEpisodeQaGate({ episodeId: "  " });
  assert.equal(report.status, "REVIEW");
  assert.equal(report.code, "EPISODE_QA_EPISODE_ID_INVALID");
  assert.equal(report.episodeId, null);
});
