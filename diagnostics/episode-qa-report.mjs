import { digestSampledFrameManifest } from "./video-frame-manifest.mjs";
import { prioritizeSceneDefects } from "./scene-defect-prioritizer.mjs";
const SHA256 = /^[a-f0-9]{64}$/i;
const SCORE_KEYS = [
  "photorealism", "anatomy", "hands", "lighting",
  "faceNeckContinuity", "bodyProportions"
];

/**
 * Combines already-produced offline/adapter QA results into an episode report.
 * It does not inspect media, call providers, verify biometric identity, or
 * authorize generation. PASS means evidence contracts passed, not that the
 * episode is approved for publication.
 */
export function buildEpisodeQaReport({
  episodeId,
  expectedSceneIds,
  scenes,
  video,
  characterAppearance,
  defectFindings,
  defectSceneEvidence,
  defectPolicy
} = {}) {
  const fail = (code, status = "REJECT", details = {}) => ({
    accepted: false,
    status,
    code,
    episodeId: typeof episodeId === "string" ? episodeId : null,
    sceneResults: [],
    identityVerified: false,
    humanReviewRequired: true,
    generationAuthorized: false,
    generationStarted: false,
    ...details
  });

  if (typeof episodeId !== "string" || !episodeId.trim() ||
      !Array.isArray(expectedSceneIds) || expectedSceneIds.length < 1 ||
      expectedSceneIds.length > 100 ||
      expectedSceneIds.some(id => typeof id !== "string" || !id.trim()) ||
      new Set(expectedSceneIds).size !== expectedSceneIds.length) {
    return fail("EPISODE_QA_MANIFEST_INVALID");
  }

  if (!Array.isArray(scenes)) return fail("EPISODE_SCENE_EVIDENCE_MISSING", "REVIEW");
  if (scenes.length !== expectedSceneIds.length) {
    return fail("EPISODE_SCENE_COUNT_MISMATCH");
  }

  const sceneResults = [];
  const assessmentIds = new Set();
  for (let i = 0; i < expectedSceneIds.length; i++) {
    const row = scenes[i];
    const expectedId = expectedSceneIds[i];
    if (!row || row.sceneId !== expectedId) {
      return fail("EPISODE_SCENE_ORDER_OR_ID_MISMATCH", "REJECT", {
        scenePosition: i, expectedSceneId: expectedId
      });
    }
    if (!row.assessment) {
      sceneResults.push({ sceneId: expectedId, status: "REVIEW", code: "SCENE_QA_EVIDENCE_MISSING" });
      continue;
    }
    const a = row.assessment;
    if (a.accepted !== true) {
      sceneResults.push({ sceneId: expectedId, status: "REJECT", code: a.code || "SCENE_QA_REJECTED" });
      continue;
    }
    if (typeof row.sceneSha256 !== "string" || !SHA256.test(row.sceneSha256) ||
        a.sceneSha256 !== row.sceneSha256 ||
        a.code !== "SCENE_VISUAL_QA_ACCEPTED" ||
        a.providerCalled !== true ||
        typeof a.providerId !== "string" || !a.providerId.trim() ||
        typeof a.model !== "string" || !a.model.trim() ||
        typeof a.assessmentId !== "string" || !a.assessmentId.trim() ||
        a.generationAuthorized !== false || a.generationStarted !== false ||
        a.identityVerified !== false || !a.checks || typeof a.checks !== "object") {
      return fail("EPISODE_SCENE_EVIDENCE_INVALID", "REJECT", { scenePosition: i });
    }
    if (assessmentIds.has(a.assessmentId)) {
      return fail("EPISODE_SCENE_ASSESSMENT_REPLAYED", "REJECT", { scenePosition: i });
    }
    assessmentIds.add(a.assessmentId);
    for (const key of SCORE_KEYS) {
      if (!Number.isFinite(a.checks[key]) || a.checks[key] < 8 || a.checks[key] > 10) {
        return fail("EPISODE_SCENE_SCORE_INVALID", "REJECT", {
          scenePosition: i, check: key
        });
      }
    }
    if (a.checks.extraFaces !== false || a.checks.reflectionArtifacts !== false ||
        !Array.isArray(a.checks.visibleDefects) || a.checks.visibleDefects.length !== 0) {
      return fail("EPISODE_SCENE_DEFECTS_PRESENT", "REJECT", { scenePosition: i });
    }
    sceneResults.push({
      sceneId: expectedId,
      sceneSha256: row.sceneSha256,
      providerId: a.providerId,
      model: a.model,
      assessmentId: a.assessmentId,
      status: "PASS",
      code: "SCENE_QA_EVIDENCE_ACCEPTED"
    });
  }

  if (sceneResults.some(row => row.status === "REJECT")) {
    return fail("EPISODE_SCENE_QA_REJECTED", "REJECT", { sceneResults });
  }

  if (!characterAppearance) {
    return fail("EPISODE_CHARACTER_APPEARANCE_EVIDENCE_MISSING", "REVIEW", {
      sceneResults, characterAppearanceResults: []
    });
  }
  if (characterAppearance.accepted !== true ||
      characterAppearance.code !== "CHARACTER_APPEARANCE_CONTINUITY_EVIDENCE_ACCEPTED" ||
      characterAppearance.episodeId !== episodeId ||
      typeof characterAppearance.providerId !== "string" || !characterAppearance.providerId.trim() ||
      typeof characterAppearance.model !== "string" || !characterAppearance.model.trim() ||
      typeof characterAppearance.assessmentId !== "string" || !characterAppearance.assessmentId.trim() ||
      characterAppearance.identityVerified !== false ||
      characterAppearance.humanReviewRequired !== true ||
      characterAppearance.generationAuthorized !== false ||
      characterAppearance.generationStarted !== false ||
      !Number.isFinite(characterAppearance.minSimilarity) ||
      characterAppearance.minSimilarity < 0.85 || characterAppearance.minSimilarity > 1 ||
      characterAppearance.sceneCount !== expectedSceneIds.length ||
      !Array.isArray(characterAppearance.scores) ||
      characterAppearance.scores.length !== expectedSceneIds.length * 2) {
    return fail("EPISODE_CHARACTER_APPEARANCE_EVIDENCE_INVALID", "REJECT", {
      sceneResults, characterAppearanceResults: []
    });
  }
  if (assessmentIds.has(characterAppearance.assessmentId)) {
    return fail("EPISODE_CHARACTER_APPEARANCE_ASSESSMENT_REPLAYED", "REJECT", {
      sceneResults
    });
  }
  assessmentIds.add(characterAppearance.assessmentId);

  const characterAppearanceResults = [];
  for (let i = 0; i < expectedSceneIds.length; i++) {
    const luna = characterAppearance.scores[i * 2];
    const leo = characterAppearance.scores[i * 2 + 1];
    if (!luna || !leo || luna.sceneId !== expectedSceneIds[i] ||
        leo.sceneId !== expectedSceneIds[i] || luna.character !== "LUNA" ||
        leo.character !== "LEO" ||
        !Number.isFinite(luna.similarityScore) || luna.similarityScore < characterAppearance.minSimilarity ||
        luna.similarityScore > 1 || !Number.isFinite(leo.similarityScore) ||
        leo.similarityScore < characterAppearance.minSimilarity || leo.similarityScore > 1) {
      return fail("EPISODE_CHARACTER_APPEARANCE_SCENE_EVIDENCE_INVALID", "REJECT", {
        sceneResults, scenePosition: i
      });
    }
    characterAppearanceResults.push({
      sceneId: expectedSceneIds[i],
      status: "PASS",
      LUNA: { similarityScore: luna.similarityScore },
      LEO: { similarityScore: leo.similarityScore }
    });
  }

  if (!video || !video.temporalAssessment || !video.geometryAssessment) {
    return fail("EPISODE_VIDEO_QA_EVIDENCE_MISSING", "REVIEW", { sceneResults });
  }
  const { videoSha256, sampledFrames, temporalAssessment: temporal, geometryAssessment: geometry } = video;
  if (typeof videoSha256 !== "string" || !SHA256.test(videoSha256) ||
      !Array.isArray(sampledFrames) || sampledFrames.length < 2 || sampledFrames.length > 120) {
    return fail("EPISODE_VIDEO_MANIFEST_INVALID", "REJECT", { sceneResults });
  }

  let previousTimestamp = -1;
  let previousIndex = -1;
  const frameIndexes = new Set();
  for (let i = 0; i < sampledFrames.length; i++) {
    const frame = sampledFrames[i];
    if (!frame || !Number.isSafeInteger(frame.index) || frame.index < 0 ||
        frameIndexes.has(frame.index) || frame.index <= previousIndex ||
        !Number.isFinite(frame.timestampMs) || frame.timestampMs < 0 ||
        frame.timestampMs <= previousTimestamp ||
        typeof frame.sha256 !== "string" || !SHA256.test(frame.sha256)) {
      return fail("EPISODE_VIDEO_FRAME_MANIFEST_INVALID", "REJECT", {
        sceneResults, framePosition: i
      });
    }
    frameIndexes.add(frame.index);
    previousIndex = frame.index;
    previousTimestamp = frame.timestampMs;
  }

  // Assessment IDs are globally unique across scene and video QA layers.
  // Reusing a scene token for a video layer is also a replay, not a new assessment.
  for (const [layer, assessment] of [["temporal", temporal], ["faceGeometry", geometry]]) {
    if (typeof assessment.assessmentId !== "string" || !assessment.assessmentId.trim() ||
        typeof assessment.providerId !== "string" || !assessment.providerId.trim() ||
        typeof assessment.model !== "string" || !assessment.model.trim()) {
      return fail("EPISODE_VIDEO_QA_ASSESSMENT_ID_INVALID", "REJECT", {
        sceneResults, assessmentLayer: layer
      });
    }
    if (assessmentIds.has(assessment.assessmentId)) {
      return fail("EPISODE_VIDEO_QA_ASSESSMENT_REPLAYED", "REJECT", {
        sceneResults, assessmentLayer: layer
      });
    }
    assessmentIds.add(assessment.assessmentId);
  }

  const temporalValid = temporal.accepted === true &&
    temporal.code === "VIDEO_TEMPORAL_QA_EVIDENCE_ACCEPTED" &&
    temporal.videoSha256 === videoSha256 &&
    temporal.sampledFrameCount === sampledFrames.length &&
    temporal.sampledFramesDigest === digestSampledFrameManifest(sampledFrames) &&
    JSON.stringify(temporal.sampledFrameManifest) === JSON.stringify(sampledFrames.map(({ index, timestampMs, sha256 }) => ({ index, timestampMs, sha256 }))) &&
    temporal.identityVerified === false && temporal.humanReviewRequired === true &&
    temporal.generationAuthorized === false && temporal.generationStarted === false;
  const geometryValid = geometry.accepted === true &&
    geometry.code === "FACE_GEOMETRY_CONTINUITY_EVIDENCE_ACCEPTED" &&
    geometry.videoSha256 === videoSha256 &&
    geometry.sampledFrameCount === sampledFrames.length &&
    geometry.sampledFramesDigest === digestSampledFrameManifest(sampledFrames) &&
    JSON.stringify(geometry.sampledFrameManifest) === JSON.stringify(sampledFrames.map(({ index, timestampMs, sha256 }) => ({ index, timestampMs, sha256 }))) &&
    geometry.identityVerified === false && geometry.humanReviewRequired === true &&
    geometry.generationAuthorized === false && geometry.generationStarted === false;

  if (temporal.accepted !== true || geometry.accepted !== true) {
    return fail("EPISODE_VIDEO_QA_REJECTED", "REJECT", {
      sceneResults,
      temporalCode: temporal.code || "VIDEO_TEMPORAL_QA_REJECTED",
      geometryCode: geometry.code || "FACE_GEOMETRY_QA_REJECTED"
    });
  }
  if (!temporalValid || !geometryValid) {
    return fail("EPISODE_VIDEO_QA_EVIDENCE_INVALID", "REJECT", { sceneResults });
  }

  let sceneDefectReport = null;
  if (defectFindings !== undefined) {
    sceneDefectReport = prioritizeSceneDefects({
      episodeId, expectedSceneIds, sceneEvidence: defectSceneEvidence,
      findings: defectFindings, policy: defectPolicy
    });
    if (sceneDefectReport.accepted !== true) {
      const reviewCodes = new Set(["SCENE_DEFECT_POLICY_NOT_APPROVED"]);
      return fail(sceneDefectReport.code,
        reviewCodes.has(sceneDefectReport.code) ? "REVIEW" : "REJECT",
        { sceneResults, characterAppearanceResults, sceneDefectReport });
    }
  }

  const missingSceneEvidence = sceneResults.some(row => row.status !== "PASS");
  if (missingSceneEvidence) {
    return {
      accepted: false,
      status: "REVIEW",
      code: "EPISODE_QA_REQUIRES_REVIEW",
      episodeId,
      sceneResults,
      characterAppearanceResults,
      characterAppearanceStatus: "PASS",
      sceneDefectReport,
      videoSha256,
      sampledFrameCount: sampledFrames.length,
      temporalProviderId: temporal.providerId,
      temporalModel: temporal.model,
      faceGeometryProviderId: geometry.providerId,
      faceGeometryModel: geometry.model,
      temporalStatus: "PASS",
      faceGeometryStatus: "PASS",
      identityVerified: false,
      humanReviewRequired: true,
      generationAuthorized: false,
      generationStarted: false
    };
  }

  return {
    accepted: true,
    status: "PASS",
    code: "EPISODE_QA_EVIDENCE_ACCEPTED",
    episodeId,
    sceneResults,
    characterAppearanceResults,
    characterAppearanceStatus: "PASS",
    sceneDefectReport,
    videoSha256,
    sampledFrameCount: sampledFrames.length,
    temporalProviderId: temporal.providerId,
    temporalModel: temporal.model,
    faceGeometryProviderId: geometry.providerId,
    faceGeometryModel: geometry.model,
    temporalStatus: "PASS",
    faceGeometryStatus: "PASS",
    identityVerified: false,
    humanReviewRequired: true,
    interpretation: "All supplied QA evidence contracts passed. This is not biometric identity proof, human approval, publication approval, or generation authorization.",
    generationAuthorized: false,
    generationStarted: false
  };
}
