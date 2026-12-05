const MAX_ANALYSIS_CHARS = 5000;
const MAX_MODEL_CHARS = 160;
const MAX_PROVIDER_CHARS = 80;

/**
 * Normalizes third-party image-model prose into an explicitly advisory record.
 * This is not trusted visual QA, face recognition, owner approval, or a generation gate.
 */
export function buildAdvisoryVisionAnalysis(input = {}) {
  const analysis = typeof input.analysis === "string" ? input.analysis.trim() : "";
  const provider = typeof input.provider === "string" ? input.provider.trim().slice(0, MAX_PROVIDER_CHARS) : "";
  const model = typeof input.model === "string" ? input.model.trim().slice(0, MAX_MODEL_CHARS) : "";
  if (!analysis || !provider || !model) {
    return { ok: false, code: "VISION_ADVISORY_INPUT_INVALID" };
  }
  return {
    ok: true,
    schemaVersion: "luna-vision-advisory-v1",
    assessmentType: "ADVISORY_IMAGE_REVIEW",
    provider,
    model,
    analysis: analysis.slice(0, MAX_ANALYSIS_CHARS),
    fallbackUsed: input.fallbackUsed === true,
    ...(input.fallbackReason ? {
      fallbackReason: String(input.fallbackReason).slice(0, 260)
    } : {}),
    providerTrust: "UNVERIFIED",
    evidenceProvenance: "THIRD_PARTY_MODEL_TEXT_ONLY",
    humanReviewRequired: true,
    identityVerified: false,
    generationAuthorized: false,
    generationStarted: false
  };
}
