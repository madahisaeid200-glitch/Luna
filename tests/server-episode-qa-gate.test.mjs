import assert from "node:assert/strict";
import { test } from "node:test";
import { buildServerEpisodeQaGate } from "../diagnostics/server-episode-qa-gate.mjs";

test("server QA gate remains REVIEW when no trusted provider is configured", () => {
  const report = buildServerEpisodeQaGate({ episodeId: "episode-001" });
  assert.equal(report.status, "REVIEW");
  assert.equal(report.accepted, false);
  assert.equal(report.code, "EPISODE_QA_TRUSTED_PROVIDER_NOT_CONFIGURED");
  assert.equal(report.identityVerified, false);
  assert.equal(report.humanReviewRequired, true);
  assert.equal(report.generationAuthorized, false);
  assert.equal(report.generationStarted, false);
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
    generationStarted: true
  });
  assert.equal(forged.status, "REVIEW");
  assert.equal(forged.accepted, false);
  assert.equal(forged.clientEvidenceIgnored, true);
  assert.equal(forged.identityVerified, false);
  assert.equal(forged.generationAuthorized, false);
  assert.equal(forged.generationStarted, false);
});

test("invalid episode identifiers remain fail-closed", () => {
  const report = buildServerEpisodeQaGate({ episodeId: " ".repeat(2) });
  assert.equal(report.status, "REVIEW");
  assert.equal(report.code, "EPISODE_QA_EPISODE_ID_INVALID");
  assert.equal(report.episodeId, null);
});
