/**
 * LUNA scene QA v1 evidence contract.
 *
 * Pure validation only: this module does not fetch R2 assets, call a vision
 * provider, establish identity, or authorize generation. Callers must supply
 * evidence assembled by trusted server code after re-reading the exact private
 * asset bytes and resolving the approved LUNA/LEO anchor records.
 */
const SHA256 = /^[a-f0-9]{64}$/;
const SCORE_KEYS = [
  "photorealism", "anatomy", "hands", "lighting",
  "faceNeckContinuity", "bodyProportions"
];

const fail = (code, status = "REJECT", details = {}) => ({
  accepted: false,
  status,
  code,
  schemaVersion: "luna.scene-qa.v1",
  ...details,
  identityVerified: false,
  biometricRecognitionPerformed: false,
  humanReviewRequired: true,
  generationAuthorized: false,
  generationStarted: false
});

function validText(value) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 256;
}

function validDigest(value) {
  return typeof value === "string" && SHA256.test(value);
}

/**
 * Validate a server-assembled scene QA evidence record.
 * Allow-lists are server configuration, never request data.
 * Every assessment and owner-review record is bound to the same exact scene
 * asset ID, SHA-256, and assessment ID before a PASS can be returned.
 */
export function validateSceneQaV1(record, {
  providerAllowlist = [],
  modelAllowlist = [],
  expectedOwnerId = ""
} = {}) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return fail("SCENE_QA_RECORD_INVALID");
  }
  if (record.schemaVersion !== "luna.scene-qa.v1") {
    return fail("SCENE_QA_SCHEMA_VERSION_UNSUPPORTED");
  }
  if (!validText(record.assessmentId) || !validText(record.episodeId) ||
      !validText(record.sceneId)) {
    return fail("SCENE_QA_IDENTIFIERS_INVALID");
  }
  if (!Array.isArray(providerAllowlist) || !Array.isArray(modelAllowlist) ||
      !validText(expectedOwnerId)) {
    return fail("SCENE_QA_SERVER_POLICY_INVALID");
  }

  const asset = record.asset;
  if (!asset || !validText(asset.assetId) || !validDigest(asset.sha256) ||
      !["image/png", "image/jpeg", "image/webp"].includes(asset.mimeType) ||
      record.provenance?.source !== "SERVER_RETRIEVED_PRIVATE_ASSET" ||
      record.provenance?.digestVerified !== true ||
      record.provenance?.assetId !== asset.assetId ||
      record.provenance?.assetSha256 !== asset.sha256) {
    return fail("SCENE_QA_ASSET_PROVENANCE_INVALID");
  }

  const anchors = record.anchors;
  for (const character of ["LUNA", "LEO"]) {
    const anchor = anchors?.[character];
    if (!anchor || !validText(anchor.assetId) || !validDigest(anchor.sha256) ||
        anchor.ownerApproved !== true || anchor.privateAssetVerified !== true) {
      return fail("SCENE_QA_CHARACTER_ANCHOR_INVALID", "REVIEW", { character });
    }
  }

  // LUNA and LEO must be represented by two distinct owner-approved assets.
  // A duplicated ID or byte-identical anchor cannot establish two-character continuity.
  if (anchors.LUNA.assetId === anchors.LEO.assetId ||
      anchors.LUNA.sha256 === anchors.LEO.sha256) {
    return fail("SCENE_QA_CHARACTER_ANCHORS_NOT_DISTINCT", "REVIEW");
  }

  const quality = record.sceneQuality;
  if (!quality || quality.decision !== "PASS" ||
      quality.assessmentId !== record.assessmentId ||
      quality.sceneAssetId !== asset.assetId ||
      quality.sceneAssetSha256 !== asset.sha256 ||
      !validText(quality.providerId) || !providerAllowlist.includes(quality.providerId) ||
      !validText(quality.modelId) || !modelAllowlist.includes(quality.modelId) ||
      !quality.scores || typeof quality.scores !== "object" ||
      Array.isArray(quality.scores)) {
    return fail("SCENE_QA_PROVIDER_EVIDENCE_INVALID", "REVIEW");
  }
  for (const key of SCORE_KEYS) {
    const score = quality.scores[key];
    if (!Number.isFinite(score) || score < 8 || score > 10) {
      return fail("SCENE_QA_QUALITY_SCORE_INVALID", "REVIEW", { check: key });
    }
  }
  if (quality.scores.extraFaces !== false ||
      quality.scores.reflectionArtifacts !== false ||
      !Array.isArray(quality.scores.visibleDefects) ||
      quality.scores.visibleDefects.length !== 0) {
    return fail("SCENE_QA_VISIBLE_DEFECTS_PRESENT", "REVIEW");
  }

  const appearance = record.characterAppearance;
  if (!appearance || appearance.decision !== "PASS" ||
      appearance.assessmentId !== record.assessmentId ||
      appearance.sceneAssetId !== asset.assetId ||
      appearance.sceneAssetSha256 !== asset.sha256 ||
      !validText(appearance.providerId) || !providerAllowlist.includes(appearance.providerId) ||
      !validText(appearance.modelId) || !modelAllowlist.includes(appearance.modelId)) {
    return fail("SCENE_QA_APPEARANCE_EVIDENCE_INVALID", "REVIEW");
  }
  for (const character of ["LUNA", "LEO"]) {
    const result = appearance[character];
    const anchor = anchors[character];
    if (!result || result.anchorAssetId !== anchor.assetId ||
        result.anchorSha256 !== anchor.sha256 ||
        !Number.isFinite(result.visualConsistencyScore) ||
        result.visualConsistencyScore < 0.85 || result.visualConsistencyScore > 1) {
      return fail("SCENE_QA_APPEARANCE_ANCHOR_MISMATCH", "REVIEW", { character });
    }
  }

  const review = record.ownerReview;
  const reviewApproved = review?.status === "APPROVED" &&
    validText(review.reviewRecordId) &&
    validText(review.reviewerId) &&
    review.reviewerId === expectedOwnerId &&
    review.assessmentId === record.assessmentId &&
    review.sceneAssetId === asset.assetId &&
    review.sceneAssetSha256 === asset.sha256 &&
    typeof review.reviewedAt === "string" &&
    Number.isFinite(Date.parse(review.reviewedAt));
  if (!reviewApproved) {
    return fail("SCENE_QA_OWNER_REVIEW_REQUIRED", "REVIEW", {
      assessmentId: record.assessmentId,
      episodeId: record.episodeId,
      sceneId: record.sceneId,
      assetSha256: asset.sha256
    });
  }

  return {
    accepted: true,
    status: "PASS",
    code: "SCENE_QA_V1_EVIDENCE_ACCEPTED",
    schemaVersion: "luna.scene-qa.v1",
    assessmentId: record.assessmentId,
    episodeId: record.episodeId,
    sceneId: record.sceneId,
    assetId: asset.assetId,
    assetSha256: asset.sha256,
    providerId: quality.providerId,
    modelId: quality.modelId,
    appearanceProviderId: appearance.providerId,
    appearanceModelId: appearance.modelId,
    ownerReviewRecordId: review.reviewRecordId,
    identityVerified: false,
    biometricRecognitionPerformed: false,
    humanReviewRequired: false,
    generationAuthorized: false,
    generationStarted: false,
    interpretation: "Scene-quality and fictional-character appearance evidence passed with owner review. This is not biometric identity proof and does not authorize generation or publication."
  };
}
