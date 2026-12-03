import { digestSampledFrameManifest } from "../diagnostics/video-frame-manifest.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildEpisodeQaReport } from "../diagnostics/episode-qa-report.mjs";

const hash = n => String(n).padStart(64, "0");
const frames = [{ index: 0, timestampMs: 0, sha256: hash(1) }, { index: 1, timestampMs: 500, sha256: hash(2) }];
const sceneAssessment = digest => ({
  accepted: true, code: "SCENE_VISUAL_QA_ACCEPTED", providerCalled: true,
  providerId: "approved-test-provider", model: "mock-vision-model-v1",
  assessmentId: "qa-fixture-" + digest.slice(-8),
  generationAuthorized: false, generationStarted: false, identityVerified: false,
  sceneSha256: digest,
  checks: {
    photorealism: 9, anatomy: 9, hands: 9, lighting: 9,
    faceNeckContinuity: 9, bodyProportions: 9,
    extraFaces: false, reflectionArtifacts: false, visibleDefects: []
  }
});
const temporal = {
  accepted: true, code: "VIDEO_TEMPORAL_QA_EVIDENCE_ACCEPTED",
  assessmentId: "temporal-fixture-001", providerId: "approved-test-video-provider", model: "mock-temporal-model-v1",
  videoSha256: hash(9), sampledFrameCount: frames.length,
  sampledFramesDigest: digestSampledFrameManifest(frames),
  sampledFrameManifest: frames.map(({ index, timestampMs, sha256 }) => ({ index, timestampMs, sha256 })),
  identityVerified: false, humanReviewRequired: true,
  generationAuthorized: false, generationStarted: false
};
const geometry = {
  accepted: true, code: "FACE_GEOMETRY_CONTINUITY_EVIDENCE_ACCEPTED",
  assessmentId: "geometry-fixture-001", providerId: "approved-test-geometry-provider", model: "mock-geometry-model-v1",
  videoSha256: hash(9), sampledFrameCount: frames.length,
  sampledFramesDigest: digestSampledFrameManifest(frames),
  sampledFrameManifest: frames.map(({ index, timestampMs, sha256 }) => ({ index, timestampMs, sha256 })),
  identityVerified: false, humanReviewRequired: true,
  generationAuthorized: false, generationStarted: false
};
const input = () => ({
  episodeId: "episode-001",
  expectedSceneIds: ["scene-01", "scene-02"],
  scenes: [
    { sceneId: "scene-01", sceneSha256: hash(11), assessment: sceneAssessment(hash(11)) },
    { sceneId: "scene-02", sceneSha256: hash(12), assessment: sceneAssessment(hash(12)) }
  ],
  video: {
    videoSha256: hash(9), sampledFrames: frames.map(frame => ({ ...frame })),
    temporalAssessment: { ...temporal }, geometryAssessment: { ...geometry }
  },
  characterAppearance: {
    accepted: true,
    code: "CHARACTER_APPEARANCE_CONTINUITY_EVIDENCE_ACCEPTED",
    episodeId: "episode-001",
    providerId: "approved-test-provider",
    model: "mock-appearance-model-v1",
    assessmentId: "appearance-fixture-001",
    minSimilarity: 0.9,
    sceneCount: 2,
    scores: [
      { sceneId: "scene-01", character: "LUNA", similarityScore: 0.96 },
      { sceneId: "scene-01", character: "LEO", similarityScore: 0.95 },
      { sceneId: "scene-02", character: "LUNA", similarityScore: 0.94 },
      { sceneId: "scene-02", character: "LEO", similarityScore: 0.97 }
    ],
    identityVerified: false,
    humanReviewRequired: true,
    generationAuthorized: false,
    generationStarted: false
  }
});

test("aggregates all scene, temporal and face-geometry evidence without unlocking generation", () => {
  const report = buildEpisodeQaReport(input());
  assert.equal(report.accepted, true);
  assert.equal(report.status, "PASS");
  assert.deepEqual(report.sceneResults.map(row => row.status), ["PASS", "PASS"]);
  assert.deepEqual(report.sceneResults.map(row => row.providerId),
    ["approved-test-provider", "approved-test-provider"]);
  assert.deepEqual(report.sceneResults.map(row => row.model),
    ["mock-vision-model-v1", "mock-vision-model-v1"]);
  assert.ok(report.sceneResults.every(row => row.assessmentId.startsWith("qa-fixture-")));
  assert.equal(report.temporalStatus, "PASS");
  assert.equal(report.faceGeometryStatus, "PASS");
  assert.equal(report.characterAppearanceStatus, "PASS");
  assert.deepEqual(report.characterAppearanceResults.map(row => row.sceneId), ["scene-01", "scene-02"]);
  assert.deepEqual(report.characterAppearanceResults.map(row => [row.LUNA.similarityScore, row.LEO.similarityScore]),
    [[0.96, 0.95], [0.94, 0.97]]);
  assert.equal(report.identityVerified, false);
  assert.equal(report.humanReviewRequired, true);
  assert.equal(report.generationAuthorized, false);
  assert.equal(report.generationStarted, false);
});


test("requires provider, model and assessment identifiers for every accepted scene", () => {
  for (const field of ["providerId", "model", "assessmentId"]) {
    const bad = input();
    delete bad.scenes[0].assessment[field];
    const report = buildEpisodeQaReport(bad);
    assert.equal(report.code, "EPISODE_SCENE_EVIDENCE_INVALID");
    assert.equal(report.generationAuthorized, false);
  }
});

test("rejects a reused provider assessment ID across different scenes", () => {
  const replayed = input();
  replayed.scenes[1].assessment.assessmentId = replayed.scenes[0].assessment.assessmentId;
  const report = buildEpisodeQaReport(replayed);
  assert.equal(report.status, "REJECT");
  assert.equal(report.code, "EPISODE_SCENE_ASSESSMENT_REPLAYED");
  assert.equal(report.scenePosition, 1);
  assert.equal(report.generationAuthorized, false);
  assert.equal(report.generationStarted, false);
});

test("requires a complete ordered scene manifest", () => {
  const bad = input();
  bad.scenes.reverse();
  assert.equal(buildEpisodeQaReport(bad).code, "EPISODE_SCENE_ORDER_OR_ID_MISMATCH");
  assert.equal(buildEpisodeQaReport({ ...input(), expectedSceneIds: ["x", "x"] }).code,
    "EPISODE_QA_MANIFEST_INVALID");
});

test("missing scene assessment yields REVIEW, never PASS", () => {
  const bad = input();
  bad.scenes[1].assessment = null;
  const report = buildEpisodeQaReport(bad);
  assert.equal(report.status, "REVIEW");
  assert.equal(report.accepted, false);
  assert.equal(report.sceneResults[1].status, "REVIEW");
  assert.equal(report.generationAuthorized, false);
});

test("a rejected scene or rejected video QA rejects the episode", () => {
  const badScene = input();
  badScene.scenes[0].assessment = { accepted: false, code: "VISION_QA_REJECTED" };
  assert.equal(buildEpisodeQaReport(badScene).status, "REJECT");
  const badVideo = input();
  badVideo.video.temporalAssessment = { accepted: false, code: "VIDEO_QA_REJECTED" };
  assert.equal(buildEpisodeQaReport(badVideo).status, "REJECT");
});

test("rejects digest, score and evidence-state inconsistencies", () => {
  const badDigest = input();
  badDigest.scenes[0].assessment.sceneSha256 = hash(99);
  assert.equal(buildEpisodeQaReport(badDigest).code, "EPISODE_SCENE_EVIDENCE_INVALID");
  const badScore = input();
  badScore.scenes[1].assessment.checks.hands = 7.9;
  assert.equal(buildEpisodeQaReport(badScore).code, "EPISODE_SCENE_SCORE_INVALID");
  const unsafe = input();
  unsafe.video.geometryAssessment.generationAuthorized = true;
  assert.equal(buildEpisodeQaReport(unsafe).code, "EPISODE_VIDEO_QA_EVIDENCE_INVALID");
});

test("binds temporal and geometry reports to the exact sampled-frame manifest", () => {
  const wrongTemporal = input();
  wrongTemporal.video.temporalAssessment.sampledFrameManifest = [
    { index: 0, timestampMs: 0, sha256: hash(1) },
    { index: 99, timestampMs: 500, sha256: hash(99) }
  ];
  assert.equal(buildEpisodeQaReport(wrongTemporal).code, "EPISODE_VIDEO_QA_EVIDENCE_INVALID");
  const wrongGeometry = input();
  wrongGeometry.video.geometryAssessment.sampledFrameManifest = [];
  assert.equal(buildEpisodeQaReport(wrongGeometry).code, "EPISODE_VIDEO_QA_EVIDENCE_INVALID");
});

test("missing video evidence requires review and malformed video manifest rejects", () => {
  const missing = input();
  missing.video.geometryAssessment = null;
  assert.equal(buildEpisodeQaReport(missing).status, "REVIEW");
  const malformed = input();
  malformed.video.videoSha256 = "bad";
  assert.equal(buildEpisodeQaReport(malformed).status, "REJECT");
});


test("rejects negative timestamps and duplicate sampled-frame indexes", () => {
  const negativeTime = input();
  negativeTime.video.sampledFrames[0].timestampMs = -1;
  assert.equal(buildEpisodeQaReport(negativeTime).code, "EPISODE_VIDEO_FRAME_MANIFEST_INVALID");

  const duplicateIndex = input();
  duplicateIndex.video.sampledFrames[1].index = duplicateIndex.video.sampledFrames[0].index;
  assert.equal(buildEpisodeQaReport(duplicateIndex).code, "EPISODE_VIDEO_FRAME_MANIFEST_INVALID");
});


test("rejects a same-length but different ordered sampled-frame manifest", () => {
  const bad = input();
  bad.video.sampledFrames = [
    { ...frames[0] },
    { ...frames[1], sha256: hash(77) }
  ];
  const report = buildEpisodeQaReport(bad);
  assert.equal(report.code, "EPISODE_VIDEO_QA_EVIDENCE_INVALID");
  assert.equal(report.generationAuthorized, false);
});

console.log("PASS: episode QA report combines ordered scene, temporal and face-geometry evidence.");
console.log("PASS: missing evidence requires review; rejected or inconsistent evidence rejects.");
test("rejects frame indexes that move backwards while timestamps increase", () => {
  const backwardsIndex = input();
  backwardsIndex.video.sampledFrames[1].index = 0;
  assert.equal(buildEpisodeQaReport(backwardsIndex).code, "EPISODE_VIDEO_FRAME_MANIFEST_INVALID");
});

test("requires assessment identifiers and model provenance for both video QA layers", () => {
  for (const [layer, field] of [
    ["temporalAssessment", "assessmentId"],
    ["temporalAssessment", "providerId"],
    ["temporalAssessment", "model"],
    ["geometryAssessment", "assessmentId"],
    ["geometryAssessment", "providerId"],
    ["geometryAssessment", "model"]
  ]) {
    const bad = input();
    delete bad.video[layer][field];
    const report = buildEpisodeQaReport(bad);
    assert.equal(report.code, "EPISODE_VIDEO_QA_ASSESSMENT_ID_INVALID");
    assert.equal(report.generationAuthorized, false);
  }
});

test("rejects replay of one assessment ID across temporal and geometry QA layers", () => {
  const replayed = input();
  replayed.video.geometryAssessment.assessmentId =
    replayed.video.temporalAssessment.assessmentId;
  const report = buildEpisodeQaReport(replayed);
  assert.equal(report.code, "EPISODE_VIDEO_QA_ASSESSMENT_REPLAYED");
  assert.equal(report.generationAuthorized, false);
  assert.equal(report.generationStarted, false);
});

console.log("PASS: even an all-PASS evidence report never verifies identity or authorizes generation.");

test("rejects assessment ID replay between a scene and either video QA layer", () => {
  const temporalReplay = input();
  temporalReplay.video.temporalAssessment.assessmentId =
    temporalReplay.scenes[0].assessment.assessmentId;
  const temporalReport = buildEpisodeQaReport(temporalReplay);
  assert.equal(temporalReport.code, "EPISODE_VIDEO_QA_ASSESSMENT_REPLAYED");
  assert.equal(temporalReport.generationAuthorized, false);
  assert.equal(temporalReport.generationStarted, false);

  const geometryReplay = input();
  geometryReplay.video.geometryAssessment.assessmentId =
    geometryReplay.scenes[1].assessment.assessmentId;
  const geometryReport = buildEpisodeQaReport(geometryReplay);
  assert.equal(geometryReport.code, "EPISODE_VIDEO_QA_ASSESSMENT_REPLAYED");
  assert.equal(geometryReport.generationAuthorized, false);
  assert.equal(geometryReport.generationStarted, false);
});


test("missing character appearance evidence requires REVIEW and never passes the episode", () => {
  const missing = input();
  delete missing.characterAppearance;
  const report = buildEpisodeQaReport(missing);
  assert.equal(report.status, "REVIEW");
  assert.equal(report.code, "EPISODE_CHARACTER_APPEARANCE_EVIDENCE_MISSING");
  assert.equal(report.generationAuthorized, false);
});

test("rejects low, reordered, cross-character and replayed appearance evidence", () => {
  const low = input();
  low.characterAppearance.scores[2].similarityScore = 0.89;
  assert.equal(buildEpisodeQaReport(low).code, "EPISODE_CHARACTER_APPEARANCE_SCENE_EVIDENCE_INVALID");

  const reordered = input();
  [reordered.characterAppearance.scores[0], reordered.characterAppearance.scores[2]] =
    [reordered.characterAppearance.scores[2], reordered.characterAppearance.scores[0]];
  assert.equal(buildEpisodeQaReport(reordered).code, "EPISODE_CHARACTER_APPEARANCE_SCENE_EVIDENCE_INVALID");

  const swapped = input();
  swapped.characterAppearance.scores[0].character = "LEO";
  assert.equal(buildEpisodeQaReport(swapped).code, "EPISODE_CHARACTER_APPEARANCE_SCENE_EVIDENCE_INVALID");

  const replayed = input();
  replayed.characterAppearance.assessmentId = replayed.scenes[0].assessment.assessmentId;
  assert.equal(buildEpisodeQaReport(replayed).code, "EPISODE_CHARACTER_APPEARANCE_ASSESSMENT_REPLAYED");
});


test("includes provenance-bound prioritized scene defects in the unified episode report", () => {
  const report = buildEpisodeQaReport({
    ...input(),
    defectPolicy: {
      enabled: true, consentConfirmed: true, externalTransferApproved: true,
      providerLicenseApproved: true,
      allowedProviderIds: ["approved-test-provider"],
      allowedModelIds: ["mock-defect-model-v1"]
    },
    defectSceneEvidence: [
      { sceneId: "scene-01", sceneSha256: hash(11), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "defect-scene-01" },
      { sceneId: "scene-02", sceneSha256: hash(12), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "defect-scene-02" }
    ],
    defectFindings: [
      { sceneId: "scene-01", sceneSha256: hash(11), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "defect-scene-01", category: "neck", severity: "critical", confidence: 0.94, subject: "LEO", code: "LEO_NECK_FACE_MISMATCH" }
    ]
  });
  assert.equal(report.status, "PASS");
  assert.equal(report.sceneDefectReport.status, "ACTION_REQUIRED");
  assert.equal(report.sceneDefectReport.sceneResults[0].priority, "CRITICAL");
  assert.equal(report.sceneDefectReport.sceneResults[0].defects[0].subject, "LEO");
  assert.equal(report.generationAuthorized, false);
  assert.equal(report.sceneDefectReport.regenerationAuthorized, false);
});

test("rejects unbound defect findings in unified report and never unlocks generation", () => {
  const report = buildEpisodeQaReport({
    ...input(),
    defectPolicy: {
      enabled: true, consentConfirmed: true, externalTransferApproved: true,
      providerLicenseApproved: true,
      allowedProviderIds: ["approved-test-provider"],
      allowedModelIds: ["mock-defect-model-v1"]
    },
    defectSceneEvidence: [
      { sceneId: "scene-01", sceneSha256: hash(11), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "defect-scene-01" },
      { sceneId: "scene-02", sceneSha256: hash(12), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "defect-scene-02" }
    ],
    defectFindings: [
      { sceneId: "scene-01", sceneSha256: hash(99), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "defect-scene-01", category: "neck", severity: "critical", confidence: 0.94, subject: "LEO", code: "LEO_NECK_FACE_MISMATCH" }
    ]
  });
  assert.equal(report.status, "REJECT");
  assert.equal(report.code, "SCENE_DEFECT_FINDING_PROVENANCE_MISMATCH");
  assert.equal(report.generationAuthorized, false);
});
