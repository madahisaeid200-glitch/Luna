import assert from "node:assert/strict";
import { test } from "node:test";
import { validateSceneQaV1 } from "../diagnostics/scene-qa-v1.mjs";

const hash = "a".repeat(64);
const otherHash = "b".repeat(64);
const policy = {
  providerAllowlist: ["vision-provider-approved"],
  modelAllowlist: ["vision-model-approved"],
  expectedOwnerId: "owner"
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
      assetId: "asset-scene-001",
      digestVerified: true,
      assetSha256: hash
    },
    anchors: {
      LUNA: { assetId: "anchor-luna", sha256: otherHash, ownerApproved: true, privateAssetVerified: true },
      LEO: { assetId: "anchor-leo", sha256: "c".repeat(64), ownerApproved: true, privateAssetVerified: true }
    },
    sceneQuality: {
      decision: "PASS",
      assessmentId: "assessment-001",
      sceneAssetId: "asset-scene-001",
      sceneAssetSha256: hash,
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
      assessmentId: "assessment-001",
      sceneAssetId: "asset-scene-001",
      sceneAssetSha256: hash,
      providerId: "vision-provider-approved",
      modelId: "vision-model-approved",
      LUNA: { anchorAssetId: "anchor-luna", anchorSha256: otherHash, visualConsistencyScore: 0.94 },
      LEO: { anchorAssetId: "anchor-leo", anchorSha256: "c".repeat(64), visualConsistencyScore: 0.92 }
    },
    ownerReview: {
      status: "APPROVED",
      reviewRecordId: "review-001",
      reviewerId: "owner",
      assessmentId: "assessment-001",
      sceneAssetId: "asset-scene-001",
      sceneAssetSha256: hash,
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
  assert.match(result.interpretation, /not biometric identity proof/i);
  assert.match(result.interpretation, /does not authorize generation or publication/i);
});

test("rejects unsupported or missing schema versions", () => {
  const record = fixture();
  record.schemaVersion = "legacy";
  assert.equal(validateSceneQaV1(record, policy).code, "SCENE_QA_SCHEMA_VERSION_UNSUPPORTED");
});

test("rejects asset digest or asset-ID provenance mismatch", () => {
  const record = fixture();
  record.provenance.assetSha256 = otherHash;
  assert.equal(validateSceneQaV1(record, policy).code, "SCENE_QA_ASSET_PROVENANCE_INVALID");
  const second = fixture();
  second.provenance.assetId = "different-asset";
  assert.equal(validateSceneQaV1(second, policy).code, "SCENE_QA_ASSET_PROVENANCE_INVALID");
});

test("requires separately approved and privately verified LUNA and LEO anchors", () => {
  const record = fixture();
  record.anchors.LEO.ownerApproved = false;
  const result = validateSceneQaV1(record, policy);
  assert.equal(result.status, "REVIEW");
  assert.equal(result.code, "SCENE_QA_CHARACTER_ANCHOR_INVALID");
  assert.equal(result.character, "LEO");
});

test("rejects a shared asset ID or identical bytes reused as both character anchors", () => {
  const sameId = fixture();
  sameId.anchors.LEO.assetId = sameId.anchors.LUNA.assetId;
  sameId.characterAppearance.LEO.anchorAssetId = sameId.anchors.LEO.assetId;
  assert.equal(validateSceneQaV1(sameId, policy).code, "SCENE_QA_CHARACTER_ANCHORS_NOT_DISTINCT");

  const sameBytes = fixture();
  sameBytes.anchors.LEO.sha256 = sameBytes.anchors.LUNA.sha256;
  sameBytes.characterAppearance.LEO.anchorSha256 = sameBytes.anchors.LEO.sha256;
  assert.equal(validateSceneQaV1(sameBytes, policy).code, "SCENE_QA_CHARACTER_ANCHORS_NOT_DISTINCT");
});

test("rejects providers and models outside server allowlists", () => {
  const record = fixture();
  record.sceneQuality.providerId = "untrusted-provider";
  assert.equal(validateSceneQaV1(record, policy).code, "SCENE_QA_PROVIDER_EVIDENCE_INVALID");
});

test("binds scene-quality evidence to the exact scene asset and assessment", () => {
  const record = fixture();
  record.sceneQuality.sceneAssetSha256 = otherHash;
  assert.equal(validateSceneQaV1(record, policy).code, "SCENE_QA_PROVIDER_EVIDENCE_INVALID");
  const second = fixture();
  second.sceneQuality.assessmentId = "different-assessment";
  assert.equal(validateSceneQaV1(second, policy).code, "SCENE_QA_PROVIDER_EVIDENCE_INVALID");
});

test("binds appearance evidence to the exact scene asset as well as each character anchor", () => {
  const record = fixture();
  record.characterAppearance.sceneAssetId = "different-scene-asset";
  assert.equal(validateSceneQaV1(record, policy).code, "SCENE_QA_APPEARANCE_EVIDENCE_INVALID");
  const second = fixture();
  second.characterAppearance.LUNA.anchorSha256 = "d".repeat(64);
  assert.equal(validateSceneQaV1(second, policy).code, "SCENE_QA_APPEARANCE_ANCHOR_MISMATCH");
});

test("uses a bounded non-biometric visual-consistency score and rejects legacy similarity fields", () => {
  const below = fixture();
  below.characterAppearance.LUNA.visualConsistencyScore = 0.849;
  assert.equal(validateSceneQaV1(below, policy).code, "SCENE_QA_APPEARANCE_ANCHOR_MISMATCH");

  const above = fixture();
  above.characterAppearance.LEO.visualConsistencyScore = 1.001;
  assert.equal(validateSceneQaV1(above, policy).code, "SCENE_QA_APPEARANCE_ANCHOR_MISMATCH");

  const legacy = fixture();
  legacy.characterAppearance.LUNA.similarityScore = legacy.characterAppearance.LUNA.visualConsistencyScore;
  delete legacy.characterAppearance.LUNA.visualConsistencyScore;
  assert.equal(validateSceneQaV1(legacy, policy).code, "SCENE_QA_APPEARANCE_ANCHOR_MISMATCH");
});

test("requires the owner review identity to match the server-configured owner", () => {
  const wrongOwner = fixture();
  wrongOwner.ownerReview.reviewerId = "someone-else";
  const rejected = validateSceneQaV1(wrongOwner, policy);
  assert.equal(rejected.status, "REVIEW");
  assert.equal(rejected.code, "SCENE_QA_OWNER_REVIEW_REQUIRED");
  assert.equal(rejected.generationAuthorized, false);

  const missingPolicy = validateSceneQaV1(fixture(), {
    providerAllowlist: policy.providerAllowlist,
    modelAllowlist: policy.modelAllowlist
  });
  assert.equal(missingPolicy.code, "SCENE_QA_SERVER_POLICY_INVALID");
});

test("keeps otherwise valid evidence in REVIEW until owner review matches the same asset and assessment", () => {
  const record = fixture();
  record.ownerReview = { status: "PENDING" };
  const result = validateSceneQaV1(record, policy);
  assert.equal(result.status, "REVIEW");
  assert.equal(result.code, "SCENE_QA_OWNER_REVIEW_REQUIRED");
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
  assert.equal(result.identityVerified, false);
  assert.equal(result.biometricRecognitionPerformed, false);

  const stale = fixture();
  stale.ownerReview.sceneAssetSha256 = otherHash;
  assert.equal(validateSceneQaV1(stale, policy).code, "SCENE_QA_OWNER_REVIEW_REQUIRED");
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
