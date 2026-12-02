/**
 * Validate a model-produced first-scene identity assessment without performing
 * image analysis, network access, storage access, or generation.
 *
 * Scores are model-reported evidence, not proof of a person's identity.
 * A successful result never authorizes generation.
 */
export function validateFirstSceneIdentityAssessment(input, options = {}) {
  const minConfidence = options.minConfidence ?? 0.9;
  const minMatchScore = options.minMatchScore ?? 0.9;
  const fail = (code, details = {}) => ({
    accepted: false,
    code,
    generationAuthorized: false,
    generationStarted: false,
    providerCalled: false,
    ...details
  });
  const digest = value => typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
  const nonEmpty = value => typeof value === "string" && value.trim().length > 0;

  if (!Number.isFinite(minConfidence) || minConfidence < 0.9 || minConfidence > 1 ||
      !Number.isFinite(minMatchScore) || minMatchScore < 0.9 || minMatchScore > 1) {
    return fail("INVALID_ASSESSMENT_THRESHOLDS");
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return fail("ASSESSMENT_INPUT_MALFORMED");
  }
  if (!digest(input.sceneSha256)) return fail("SCENE_DIGEST_INVALID");
  if (!nonEmpty(input.assessmentId) || !nonEmpty(input.engine) ||
      !nonEmpty(input.model) || !nonEmpty(input.assessedAt) ||
      !Number.isFinite(Date.parse(input.assessedAt))) {
    return fail("ASSESSMENT_PROVENANCE_INCOMPLETE");
  }
  if (!input.characters || typeof input.characters !== "object") {
    return fail("CHARACTER_ASSESSMENTS_MISSING");
  }

  const subjectIds = [];
  for (const characterId of ["LUNA", "LEO"]) {
    const item = input.characters[characterId];
    if (!item || typeof item !== "object") {
      return fail("CHARACTER_ASSESSMENT_MISSING", { characterId });
    }
    if (item.characterId !== characterId) {
      return fail("CHARACTER_ID_MISMATCH", { characterId });
    }
    if (item.assessmentId !== input.assessmentId) {
      return fail("ASSESSMENT_ID_MISMATCH", { characterId });
    }
    if (!nonEmpty(item.candidateId) || !digest(item.anchorSha256) ||
        !digest(item.boundAnchorSha256) ||
        item.anchorSha256.toLowerCase() !== item.boundAnchorSha256.toLowerCase()) {
      return fail("ANCHOR_BINDING_INVALID", { characterId });
    }
    if (!digest(item.sceneSha256) ||
        item.sceneSha256.toLowerCase() !== input.sceneSha256.toLowerCase()) {
      return fail("SCENE_BINDING_MISMATCH", { characterId });
    }
    if (!nonEmpty(item.subjectId)) return fail("SUBJECT_ID_MISSING", { characterId });
    subjectIds.push(item.subjectId);
    if (item.decision !== "PASS") return fail("IDENTITY_MATCH_NOT_PASSED", { characterId });
    if (item.faceVisible !== true || item.faceAssessable !== true) {
      return fail("FACE_NOT_ASSESSABLE", { characterId });
    }
    if (!Number.isFinite(item.confidence) || item.confidence < 0 || item.confidence > 1) {
      return fail("IDENTITY_CONFIDENCE_INVALID", { characterId });
    }
    if (item.confidence < minConfidence) {
      return fail("IDENTITY_CONFIDENCE_BELOW_THRESHOLD", { characterId });
    }
    if (!Number.isFinite(item.matchScore) || item.matchScore < 0 || item.matchScore > 1) {
      return fail("IDENTITY_MATCH_SCORE_INVALID", { characterId });
    }
    if (item.matchScore < minMatchScore) {
      return fail("IDENTITY_MATCH_SCORE_BELOW_THRESHOLD", { characterId });
    }
    if (!Array.isArray(item.mismatchObservations)) {
      return fail("MISMATCH_OBSERVATIONS_MALFORMED", { characterId });
    }
    if (item.mismatchObservations.length !== 0) {
      return fail("IDENTITY_MISMATCH_OBSERVATIONS_PRESENT", { characterId });
    }
  }
  if (subjectIds[0] === subjectIds[1]) {
    return fail("CHARACTERS_NOT_DISTINCT_SUBJECTS");
  }
  if (input.characters.LUNA.candidateId === input.characters.LEO.candidateId ||
      input.characters.LUNA.anchorSha256.toLowerCase() === input.characters.LEO.anchorSha256.toLowerCase()) {
    return fail("CHARACTER_ANCHORS_NOT_DISTINCT");
  }

  return {
    accepted: true,
    code: "BOTH_CHARACTER_MODEL_ASSESSMENTS_ACCEPTED",
    sceneSha256: input.sceneSha256.toLowerCase(),
    characters: {
      LUNA: { candidateId: input.characters.LUNA.candidateId, anchorSha256: input.characters.LUNA.anchorSha256.toLowerCase() },
      LEO: { candidateId: input.characters.LEO.candidateId, anchorSha256: input.characters.LEO.anchorSha256.toLowerCase() }
    },
    assessmentId: input.assessmentId,
    engine: input.engine,
    model: input.model,
    assessedAt: input.assessedAt,
    interpretation: "Model-reported QA evidence only; not definitive identity proof.",
    generationAuthorized: false,
    generationStarted: false,
    providerCalled: false
  };
}
