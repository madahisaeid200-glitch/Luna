const CHARACTERS = ["LUNA", "LEO"];
const SHA256 = /^[a-f0-9]{64}$/i;
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;

/**
 * Validates provider-reported visual similarity to immutable character anchor
 * assets across ordered episode scenes. This is an evidence contract only:
 * it does not inspect pixels, recognize a person, prove identity, or authorize
 * generation. Similarity thresholds require calibration on licensed test data.
 */
export function validateCharacterAppearanceContinuity({
  episodeId,
  referenceAssets,
  scenes,
  evidence,
  policy,
  minSimilarity = 0.9
} = {}) {
  const fail = (code, details = {}) => ({
    accepted: false,
    code,
    identityVerified: false,
    humanReviewRequired: true,
    generationAuthorized: false,
    generationStarted: false,
    ...details
  });

  if (typeof episodeId !== "string" || !SAFE_ID.test(episodeId) ||
      !referenceAssets || typeof referenceAssets !== "object" || Array.isArray(referenceAssets) ||
      !Array.isArray(scenes) || scenes.length < 1 || scenes.length > 100 ||
      !Number.isFinite(minSimilarity) || minSimilarity < 0.85 || minSimilarity > 1) {
    return fail("CHARACTER_APPEARANCE_INPUT_INVALID");
  }

  const references = {};
  for (const character of CHARACTERS) {
    const ref = referenceAssets[character];
    if (!ref || typeof ref.assetId !== "string" || !SAFE_ID.test(ref.assetId) ||
        typeof ref.sha256 !== "string" || !SHA256.test(ref.sha256)) {
      return fail("CHARACTER_REFERENCE_ASSET_INVALID", { character });
    }
    references[character] = { assetId: ref.assetId, sha256: ref.sha256.toLowerCase() };
  }

  // LUNA and LEO must have independently approved anchors. Reusing the same
  // asset ID or digest for both can silently collapse two character identities.
  if (references.LUNA.assetId === references.LEO.assetId ||
      references.LUNA.sha256 === references.LEO.sha256) {
    return fail("CHARACTER_REFERENCE_ASSETS_NOT_DISTINCT");
  }

  const sceneIds = new Set();
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    if (!scene || typeof scene.sceneId !== "string" || !SAFE_ID.test(scene.sceneId) ||
        sceneIds.has(scene.sceneId) || typeof scene.sceneSha256 !== "string" ||
        !SHA256.test(scene.sceneSha256)) {
      return fail("CHARACTER_APPEARANCE_SCENE_MANIFEST_INVALID", { scenePosition: i });
    }
    sceneIds.add(scene.sceneId);
  }

  if (!policy || policy.enabled !== true) return fail("CHARACTER_APPEARANCE_QA_DISABLED");
  if (policy.consentConfirmed !== true) return fail("CHARACTER_APPEARANCE_CONSENT_REQUIRED");
  if (policy.externalTransferApproved !== true) return fail("CHARACTER_APPEARANCE_EXTERNAL_TRANSFER_NOT_APPROVED");
  if (policy.providerLicenseApproved !== true) return fail("CHARACTER_APPEARANCE_PROVIDER_LICENSE_NOT_APPROVED");
  if (!Array.isArray(policy.allowedProviderIds) || policy.allowedProviderIds.length === 0 ||
      policy.allowedProviderIds.some(id => typeof id !== "string" || !id.trim())) {
    return fail("CHARACTER_APPEARANCE_PROVIDER_ALLOWLIST_INVALID");
  }
  if (!Array.isArray(policy.allowedModelIds) || policy.allowedModelIds.length === 0 ||
      policy.allowedModelIds.some(id => typeof id !== "string" || !id.trim())) {
    return fail("CHARACTER_APPEARANCE_MODEL_ALLOWLIST_INVALID");
  }

  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence) ||
      evidence.episodeId !== episodeId ||
      typeof evidence.providerId !== "string" || !evidence.providerId.trim() ||
      !policy.allowedProviderIds.includes(evidence.providerId) ||
      typeof evidence.model !== "string" || !evidence.model.trim() ||
      !policy.allowedModelIds.includes(evidence.model) ||
      typeof evidence.assessmentId !== "string" || !evidence.assessmentId.trim() ||
      evidence.normalizationVersion !== "appearance-reference-v1" ||
      !Array.isArray(evidence.scenes) || evidence.scenes.length !== scenes.length) {
    return fail("CHARACTER_APPEARANCE_EVIDENCE_INVALID");
  }

  const scores = [];
  for (let i = 0; i < scenes.length; i++) {
    const expected = scenes[i];
    const row = evidence.scenes[i];
    if (!row || row.sceneId !== expected.sceneId ||
        row.sceneSha256?.toLowerCase() !== expected.sceneSha256.toLowerCase()) {
      return fail("CHARACTER_APPEARANCE_SCENE_EVIDENCE_MISMATCH", { scenePosition: i });
    }
    for (const character of CHARACTERS) {
      const observation = row[character];
      const reference = references[character];
      if (!observation || observation.referenceAssetId !== reference.assetId ||
          typeof observation.referenceSha256 !== "string" ||
          observation.referenceSha256.toLowerCase() !== reference.sha256) {
        return fail("CHARACTER_APPEARANCE_REFERENCE_MISMATCH", { scenePosition: i, character });
      }
      if (observation.visible !== true || observation.assessable !== true ||
          !Number.isFinite(observation.similarityScore) ||
          observation.similarityScore < 0 || observation.similarityScore > 1) {
        return fail("CHARACTER_APPEARANCE_OBSERVATION_INVALID", { scenePosition: i, character });
      }
      scores.push({ sceneId: expected.sceneId, character, similarityScore: observation.similarityScore });
      if (observation.similarityScore < minSimilarity) {
        return fail("CHARACTER_APPEARANCE_SIMILARITY_BELOW_THRESHOLD", {
          scenePosition: i, character, similarityScore: observation.similarityScore, minSimilarity
        });
      }
    }
  }

  return {
    accepted: true,
    code: "CHARACTER_APPEARANCE_CONTINUITY_EVIDENCE_ACCEPTED",
    episodeId,
    providerId: evidence.providerId,
    model: evidence.model,
    assessmentId: evidence.assessmentId,
    normalizationVersion: evidence.normalizationVersion,
    referenceAssets: references,
    sceneCount: scenes.length,
    minSimilarity,
    scores,
    identityVerified: false,
    humanReviewRequired: true,
    interpretation: "Provider-reported visual similarity to the supplied fictional-character anchor assets only; not biometric identity verification.",
    generationAuthorized: false,
    generationStarted: false
  };
}
