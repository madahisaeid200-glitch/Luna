/**
 * Fail-closed server boundary for episode QA.
 *
 * Readiness values are derived by the Worker from server-owned bindings only.
 * Client evidence is never an input. Even when infrastructure is present this
 * gate remains REVIEW until a trusted assessment pipeline is implemented.
 */
export function buildServerEpisodeQaGate({ episodeId, readiness = {} } = {}) {
  const validEpisodeId = typeof episodeId === "string" &&
    episodeId.trim().length > 0 && episodeId.length <= 128;
  const checks = {
    privateAssetBindingPresent: readiness.privateAssetBindingPresent === true,
    privateAssetRoundTripVerified: readiness.privateAssetRoundTripVerified === true,
    trustedVisionProvider: readiness.trustedVisionProviderConfigured === true,
    trustedVideoDecoder: readiness.trustedVideoDecoderConfigured === true
  };
  const blockers = [];
  if (!checks.privateAssetBindingPresent) blockers.push("PRIVATE_ASSET_BINDING_NOT_CONFIGURED");
  if (!checks.privateAssetRoundTripVerified) blockers.push("PRIVATE_ASSET_ROUND_TRIP_NOT_VERIFIED");
  if (!checks.trustedVisionProvider) blockers.push("TRUSTED_VISION_PROVIDER_NOT_CONFIGURED");
  if (!checks.trustedVideoDecoder) blockers.push("TRUSTED_VIDEO_DECODER_NOT_CONFIGURED");

  return {
    accepted: false,
    status: "REVIEW",
    code: !validEpisodeId
      ? "EPISODE_QA_EPISODE_ID_INVALID"
      : blockers[0] || "EPISODE_QA_TRUSTED_ASSESSMENT_PIPELINE_NOT_IMPLEMENTED",
    episodeId: validEpisodeId ? episodeId.trim() : null,
    evidenceSource: "SERVER_ONLY_PROVIDER_REQUIRED",
    readiness: checks,
    blockers,
    clientEvidenceIgnored: true,
    identityVerified: false,
    biometricRecognitionPerformed: false,
    humanReviewRequired: true,
    generationAuthorized: false,
    generationStarted: false,
    noProviderRequestStarted: true,
    interpretation: "Infrastructure readiness is diagnostic only. No trusted server-side media assessment pipeline is active; client-supplied assessments and approval flags are never accepted."
  };
}
