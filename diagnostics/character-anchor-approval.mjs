const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const REQUIRED_CHECKS = [
  "faceAppearanceReviewed",
  "hairAndStyleReviewed",
  "neckAndBodyContinuityReviewed",
  "bodyProportionsReviewed",
  "handsAndAnatomyReviewed",
  "lightingAndImageQualityReviewed",
  "characterDistinctnessReviewed"
];

function hasExactReviewChecklist(checks) {
  if (!checks || typeof checks !== "object" || Array.isArray(checks)) return false;
  const keys = Object.keys(checks);
  return keys.length === REQUIRED_CHECKS.length &&
    REQUIRED_CHECKS.every(key => Object.hasOwn(checks, key) && checks[key] === true);
}

/**
 * Creates an immutable approval record for a human-reviewed LUNA/LEO anchor.
 * The asset must come from a trusted server-side integrity-verified read.
 * This contract does not inspect pixels, authenticate the human, or itself
 * persist the record; callers must enforce the owner approval boundary.
 */
export function buildCharacterAnchorApproval({
  asset,
  character,
  decision,
  reviewerId,
  approvalId,
  approvedAt,
  checks
} = {}) {
  const fail = code => ({ accepted: false, code, humanReviewRequired: true });
  if (!asset || asset.valid !== true || !asset.manifest ||
      asset.manifest.kind !== "image" ||
      !SAFE_ID.test(asset.manifest.assetId ?? "") ||
      !SAFE_ID.test(asset.manifest.episodeId ?? "") ||
      !SHA256.test(asset.manifest.sha256 ?? "") ||
      !["image/png", "image/jpeg", "image/webp"].includes(asset.manifest.mimeType) ||
      typeof asset.manifest.storageKey !== "string" ||
      asset.manifest.storageKey !==
        "episodes/" + asset.manifest.episodeId + "/assets/" +
        asset.manifest.assetId + "/" + asset.manifest.sha256) {
    return fail("CHARACTER_ANCHOR_ASSET_NOT_VERIFIED");
  }
  if (character !== "LUNA" && character !== "LEO") {
    return fail("CHARACTER_ANCHOR_CHARACTER_INVALID");
  }
  if (decision !== "APPROVE") {
    return fail("CHARACTER_ANCHOR_APPROVAL_NOT_GRANTED");
  }
  if (typeof reviewerId !== "string" || !reviewerId.trim() || reviewerId.length > 256) {
    return fail("CHARACTER_ANCHOR_REVIEWER_INVALID");
  }
  if (!SAFE_ID.test(approvalId ?? "") ||
      typeof approvedAt !== "string" ||
      !Number.isFinite(Date.parse(approvedAt)) ||
      new Date(approvedAt).toISOString() !== approvedAt) {
    return fail("CHARACTER_ANCHOR_APPROVAL_METADATA_INVALID");
  }
  if (!hasExactReviewChecklist(checks)) {
    return fail("CHARACTER_ANCHOR_REVIEW_CHECKLIST_INCOMPLETE");
  }

  return Object.freeze({
    accepted: true,
    status: "APPROVED",
    schemaVersion: 1,
    approvalId,
    character,
    assetId: asset.manifest.assetId,
    episodeId: asset.manifest.episodeId,
    sha256: asset.manifest.sha256,
    storageKey: asset.manifest.storageKey,
    mimeType: asset.manifest.mimeType,
    approvedAt,
    reviewerRole: "OWNER",
    reviewerId: reviewerId.trim(),
    decision: "APPROVE",
    checks: Object.freeze(Object.fromEntries(REQUIRED_CHECKS.map(key => [key, true]))),
    provenance: "OWNER_APPROVED_VERIFIED_ASSET",
    identityVerified: false,
    biometricRecognitionPerformed: false,
    humanReviewRequired: true,
    generationAuthorized: false,
    generationStarted: false
  });
}

export { REQUIRED_CHECKS as CHARACTER_ANCHOR_REVIEW_CHECKS };


/**
 * Revalidates a persisted approval against the exact verified asset before
 * any future trusted QA service may consume it. JSON loaded from storage is
 * treated as untrusted until every binding and safety flag is checked.
 */
export function verifyCharacterAnchorApproval(approval, asset, expectedOwnerId) {
  const fail = code => ({ valid: false, code });
  if (typeof expectedOwnerId !== "string" || !expectedOwnerId.trim() || expectedOwnerId.length > 256) {
    return fail("CHARACTER_ANCHOR_OWNER_POLICY_INVALID");
  }
  if (!approval || approval.accepted !== true || approval.status !== "APPROVED" ||
      approval.schemaVersion !== 1 ||
      !SAFE_ID.test(approval.approvalId ?? "") ||
      !["LUNA", "LEO"].includes(approval.character) ||
      approval.decision !== "APPROVE" ||
      approval.reviewerRole !== "OWNER" ||
      typeof approval.reviewerId !== "string" || !approval.reviewerId.trim() || approval.reviewerId.length > 256 ||
      approval.provenance !== "OWNER_APPROVED_VERIFIED_ASSET" ||
      approval.identityVerified !== false ||
      approval.biometricRecognitionPerformed !== false ||
      approval.humanReviewRequired !== true ||
      approval.generationAuthorized !== false ||
      approval.generationStarted !== false ||
      typeof approval.approvedAt !== "string" ||
      !Number.isFinite(Date.parse(approval.approvedAt)) ||
      new Date(approval.approvedAt).toISOString() !== approval.approvedAt ||
      !hasExactReviewChecklist(approval.checks)) {
    return fail("CHARACTER_ANCHOR_APPROVAL_RECORD_INVALID");
  }
  if (approval.reviewerId.trim() !== expectedOwnerId.trim()) {
    return fail("CHARACTER_ANCHOR_REVIEWER_MISMATCH");
  }
  const manifest = asset?.manifest;
  const manifestValid = asset?.valid === true && manifest &&
    manifest.schemaVersion === 1 &&
    manifest.kind === "image" &&
    SAFE_ID.test(manifest.assetId ?? "") &&
    SAFE_ID.test(manifest.episodeId ?? "") &&
    SHA256.test(manifest.sha256 ?? "") &&
    ["image/png", "image/jpeg", "image/webp"].includes(manifest.mimeType) &&
    manifest.storageKey ===
      "episodes/" + manifest.episodeId + "/assets/" +
      manifest.assetId + "/" + manifest.sha256;
  if (!manifestValid ||
      approval.assetId !== manifest.assetId ||
      approval.episodeId !== manifest.episodeId ||
      approval.sha256 !== manifest.sha256 ||
      approval.storageKey !== manifest.storageKey ||
      approval.mimeType !== manifest.mimeType) {
    return fail("CHARACTER_ANCHOR_ASSET_BINDING_MISMATCH");
  }
  return {
    valid: true,
    character: approval.character,
    approvalId: approval.approvalId,
    assetId: approval.assetId,
    sha256: approval.sha256,
    storageKey: approval.storageKey,
    checks: Object.fromEntries(REQUIRED_CHECKS.map(key => [key, true]))
  };
}
