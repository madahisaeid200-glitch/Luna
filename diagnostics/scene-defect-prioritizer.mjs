const CATEGORIES = new Set([
  "face", "neck", "hands", "lighting", "motion",
  "body-proportions", "character-consistency", "environment"
]);
const SEVERITY = { low: 1, medium: 2, high: 3, critical: 4 };
const SAFE_CODE = /^[A-Z0-9][A-Z0-9_.-]{0,79}$/;

const ACTIONS = {
  face: "Review facial structure, expression and facial detail against the approved character anchor.",
  neck: "Review head-to-neck transition, skin tone, anatomy and lighting continuity.",
  hands: "Review finger count, hand anatomy, contact points and object interaction.",
  lighting: "Review face/body light direction, shadow consistency and exposure across cuts.",
  motion: "Review movement continuity, pose transitions and temporal artifacts.",
  "body-proportions": "Review body proportions and anatomical consistency against the approved character design.",
  "character-consistency": "Compare the character independently with the approved LUNA or LEO reference asset.",
  environment: "Review background geometry, reflections, object continuity and scene lighting."
};

/**
 * Prioritizes trusted, already-produced scene defect findings.
 * It does not inspect media, create evidence, call a provider, or authorize
 * regeneration. A recommendation is advisory and always requires human review.
 */
export function prioritizeSceneDefects({
  episodeId, expectedSceneIds, sceneEvidence, findings, policy
} = {}) {
  const fail = code => ({
    accepted: false, status: "REVIEW", code, episodeId: episodeId ?? null,
    sceneResults: [], humanReviewRequired: true,
    regenerationAuthorized: false, regenerationStarted: false
  });
  const safeId = value => typeof value === "string" &&
    /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(value);
  if (!safeId(episodeId) || !Array.isArray(expectedSceneIds) ||
      expectedSceneIds.length < 1 || expectedSceneIds.length > 100 ||
      expectedSceneIds.some(id => !safeId(id)) ||
      new Set(expectedSceneIds).size !== expectedSceneIds.length ||
      !Array.isArray(sceneEvidence) || sceneEvidence.length !== expectedSceneIds.length ||
      !Array.isArray(findings) || findings.length > 1000) {
    return fail("SCENE_DEFECT_INPUT_INVALID");
  }
  if (!policy || policy.enabled !== true || policy.consentConfirmed !== true ||
      policy.externalTransferApproved !== true || policy.providerLicenseApproved !== true ||
      !Array.isArray(policy.allowedProviderIds) || policy.allowedProviderIds.length < 1 ||
      policy.allowedProviderIds.some(id => typeof id !== "string" || !id.trim()) ||
      !Array.isArray(policy.allowedModelIds) || policy.allowedModelIds.length < 1 ||
      policy.allowedModelIds.some(id => typeof id !== "string" || !id.trim())) {
    return fail("SCENE_DEFECT_POLICY_NOT_APPROVED");
  }

  const evidenceByScene = new Map();
  const assessmentIds = new Set();
  for (let i = 0; i < expectedSceneIds.length; i++) {
    const evidence = sceneEvidence[i];
    if (!evidence || evidence.sceneId !== expectedSceneIds[i] ||
        typeof evidence.sceneSha256 !== "string" ||
        !/^[a-f0-9]{64}$/i.test(evidence.sceneSha256) ||
        !policy.allowedProviderIds.includes(evidence.providerId) ||
        !policy.allowedModelIds.includes(evidence.model) ||
        typeof evidence.assessmentId !== "string" || !evidence.assessmentId.trim()) {
      return fail("SCENE_DEFECT_SCENE_EVIDENCE_INVALID");
    }
    if (assessmentIds.has(evidence.assessmentId)) {
      return fail("SCENE_DEFECT_ASSESSMENT_REPLAYED");
    }
    assessmentIds.add(evidence.assessmentId);
    evidenceByScene.set(evidence.sceneId, evidence);
  }

  const allowed = new Set(expectedSceneIds);
  const grouped = new Map(expectedSceneIds.map(id => [id, []]));
  for (const finding of findings) {
    if (!finding || !allowed.has(finding.sceneId) ||
        !CATEGORIES.has(finding.category) ||
        !Object.hasOwn(SEVERITY, finding.severity) ||
        !Number.isFinite(finding.confidence) ||
        finding.confidence < 0 || finding.confidence > 1 ||
        !SAFE_CODE.test(finding.code ?? "") ||
        !["LUNA", "LEO", "BOTH", "SCENE"].includes(finding.subject ?? "SCENE")) {
      return fail("SCENE_DEFECT_FINDING_INVALID");
    }
    const source = evidenceByScene.get(finding.sceneId);
    if (finding.sceneSha256 !== source.sceneSha256 ||
        finding.providerId !== source.providerId ||
        finding.model !== source.model ||
        finding.assessmentId !== source.assessmentId) {
      return fail("SCENE_DEFECT_FINDING_PROVENANCE_MISMATCH");
    }
    if (finding.confidence >= 0.6) grouped.get(finding.sceneId).push(finding);
  }

  const sceneResults = expectedSceneIds.map(sceneId => {
    const ranked = grouped.get(sceneId).slice().sort((a, b) =>
      SEVERITY[b.severity] - SEVERITY[a.severity] ||
      b.confidence - a.confidence ||
      a.category.localeCompare(b.category)
    );
    const top = ranked[0];
    const regenerationRecommended = ranked.some(item =>
      item.severity === "high" || item.severity === "critical"
    );
    return {
      sceneId,
      status: ranked.length ? (regenerationRecommended ? "ACTION_REQUIRED" : "REVIEW") : "NO_CONFIRMED_DEFECT",
      priority: top ? top.severity.toUpperCase() : "NONE",
      defectCount: ranked.length,
      regenerationRecommended,
      defects: ranked.map(item => ({
        category: item.category,
        severity: item.severity,
        confidence: item.confidence,
        subject: item.subject ?? "SCENE",
        code: item.code,
        recommendedAction: ACTIONS[item.category]
      }))
    };
  });

  return {
    accepted: true,
    status: sceneResults.some(row => row.status === "ACTION_REQUIRED") ? "ACTION_REQUIRED" :
      sceneResults.some(row => row.status === "REVIEW") ? "REVIEW" : "NO_CONFIRMED_DEFECT",
    code: "SCENE_DEFECT_PRIORITIES_COMPUTED",
    episodeId,
    sceneResults,
    humanReviewRequired: true,
    regenerationAuthorized: false,
    regenerationStarted: false,
    interpretation: "Prioritized provenance-bound provider findings only; no media inspection or regeneration was performed."
  };
}
