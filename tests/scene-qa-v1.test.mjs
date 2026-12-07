import assert from "node:assert/strict";
import { test } from "node:test";
import { validateSceneQaV1 } from "../diagnostics/scene-qa-v1.mjs";

const hash = "a".repeat(64);
const otherHash = "b".repeat(64);
const policy = {
  providerAllowlist: ["vision-provider-approved"],
  modelAllowlist: ["vision-model-approved"]
};

function fixture() {
  return {
    schemaVersion: "luna.scene-qa.v1",
    assessmentId: "assessment-001",
    episodeId: "episode-001",
    sceneId: "scene-001",
    asset: { assetId: "asset-scene-001", sha256: hash, mimeType: "image/png" },
    provenance: {
      source: "SERVER_RETRIEVED_PRIVATE_ASSET",
      digestVerified: true,
      assetSha256: hash
    },
    anchors: {
      LUNA: { assetId: "anchor-luna", sha256: otherHash, ownerApproved: true, privateAssetVerified: true },
      LEO: { assetId: "anchor-leo", sha256: "c".repeat(64), ownerApproved: true, privateAssetVerified: true }
    },
    sceneQuality: {
      decision: "PASS",
      providerId: "vision-provider-approved",
      modelId: "vision-model-approved",
      scores: {
        photorealism: 9, anatomy: 9, hands: 8.5, lighting: 9,
        faceNeckContinuity: 9, bodyProportions: 9,
        extraFaces: false, reflectionArtifacts: false, visibleDefects: []
      }
    },
    characterAppearance: {
      decision: "PASS",
      providerId: "vision-provider-approved",
      modelId: "vision-model-approved",
      LUNA: { anchorAssetId: "anchor-luna", anchorSha256: otherHash, similarityScore: 0.94 },
      LEO: { anchorAssetId: "anchor-leo", anchorSha256: "c".repeat(64), similarityScore: 0.92 }
    },
    ownerReview: {
      status: "APPROVED",
      reviewRecordId: "review-001",
      reviewerId: "owner",
      reviewedAt: "2026-12-07T09:00:00.000Z"
    }
  };
}

test("accepts a complete v1 evidence record but never verifies identity or authorizes generation", () => {
  const result = validateSceneQaV1(fixture(), policy);
  assert.equal(result.status, "PASS");
  assert.equal(result.accepted, true);
  assert.equal(result.identityVerified, false);
  assert.equal(result.biometricRecognitionPerformed, false);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
});

test("rejects unsupported or missing schema versions", () => {
  const record = fixture();
  record.schemaVersion = "legacy";
  assert.equal(validateSceneQaV1(record, policy).code, "SCENE_QA_SCHEMA_VERSION_UNSUPPORTED");
});

test("rejects asset digest provenance mismatch", () => {
  const record = fixture();
  record.provenance.assetSha256 = otherHash;
  assert.equal(validateSceneQaV1(record, policy).code, "SCENE_QA_ASSET_PROVENANCE_INVALID");
});

test("requires separately approved and privately verified LUNA and LEO anchors", () => {
  const record = fixture();
  record.anchors.LEO.ownerApproved = false;
  const result = validateSceneQaV1(record, policy);
  assert.equal(result.status, "REVIEW");
  assert.equal(result.code, "SCENE_QA_CHARACTER_ANCHOR_INVALID");
  assert.equal(result.character, "LEO");
});

test("rejects providers and models outside server allowlists", () => {
  const record = fixture();
  record.sceneQuality.providerId = "untrusted-provider";
  assert.equal(validateSceneQaV1(record, policy).code, "SCENE_QA_PROVIDER_EVIDENCE_INVALID");
});

test("requires exact per-character anchor IDs and digests", () => {
  const record = fixture();
  record.characterAppearance.LUNA.anchorSha256 = "d".repeat(64);
  assert.equal(validateSceneQaV1(record, policy).code, "SCENE_QA_APPEARANCE_ANCHOR_MISMATCH");
});

test("keeps otherwise valid evidence in REVIEW until owner review is recorded", () => {
  const record = fixture();
  record.ownerReview = { status: "PENDING" };
  const result = validateSceneQaV1(record, policy);
  assert.equal(result.status, "REVIEW");
  assert.equal(result.code, "SCENE_QA_OWNER_REVIEW_REQUIRED");
  assert.equal(result.generationAuthorized, false);
});

test("rejects incomplete quality scores and visible defects", () => {
  const record = fixture();
  record.sceneQuality.scores.hands = 7.9;
  assert.equal(validateSceneQaV1(record, policy).code, "SCENE_QA_QUALITY_SCORE_INVALID");
  const second = fixture();
  second.sceneQuality.scores.visibleDefects = ["neck seam"];
  assert.equal(validateSceneQaV1(second, policy).code, "SCENE_QA_VISIBLE_DEFECTS_PRESENT");
});

test("client-supplied authorization and identity claims cannot override fixed output boundaries", () => {
  const record = fixture();
  record.identityVerified = true;
  record.biometricRecognitionPerformed = true;
  record.generationAuthorized = true;
  record.generationStarted = true;
  const result = validateSceneQaV1(record, policy);
  assert.equal(result.identityVerified, false);
  assert.equal(result.biometricRecognitionPerformed, false);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
});
