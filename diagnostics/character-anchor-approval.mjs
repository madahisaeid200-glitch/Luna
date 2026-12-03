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
  if (!SAFE_ID.test(approvalId ?? "") ||
      typeof approvedAt !== "string" ||
      !Number.isFinite(Date.parse(approvedAt)) ||
      new Date(approvedAt).toISOString() !== approvedAt) {
    return fail("CHARACTER_ANCHOR_APPROVAL_METADATA_INVALID");
  }
  if (!checks || REQUIRED_CHECKS.some(key => checks[key] !== true)) {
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
