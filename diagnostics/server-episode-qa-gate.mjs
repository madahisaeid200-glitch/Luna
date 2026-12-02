/**
 * Fail-closed server boundary for episode QA.
 *
 * This endpoint intentionally has no client-evidence input. Until trusted
 * media storage, provenance checks, and a server-owned vision/video provider
 * are wired into the Worker, every request remains REVIEW.
 */
export function buildServerEpisodeQaGate({ episodeId } = {}) {
  const validEpisodeId = typeof episodeId === "string" &&
    episodeId.trim().length > 0 && episodeId.length <= 128;

  return {
    accepted: false,
    status: "REVIEW",
    code: validEpisodeId
      ? "EPISODE_QA_TRUSTED_PROVIDER_NOT_CONFIGURED"
      : "EPISODE_QA_EPISODE_ID_INVALID",
    episodeId: validEpisodeId ? episodeId.trim() : null,
    evidenceSource: "SERVER_ONLY_PROVIDER_REQUIRED",
    clientEvidenceIgnored: true,
    identityVerified: false,
    humanReviewRequired: true,
    generationAuthorized: false,
    generationStarted: false,
    interpretation: "No trusted server-side media QA provider is configured. Client-supplied assessments and approval flags are never accepted."
  };
}
