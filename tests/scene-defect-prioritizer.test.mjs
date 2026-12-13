import assert from "node:assert/strict";
import { test } from "node:test";
import { prioritizeSceneDefects } from "../diagnostics/scene-defect-prioritizer.mjs";

const policy = {
  enabled: true, consentConfirmed: true, externalTransferApproved: true,
  providerLicenseApproved: true,
  allowedProviderIds: ["approved-test-provider"],
  allowedModelIds: ["mock-defect-model-v1"]
};
const sceneEvidence = [
  { sceneId: "scene-01", sceneSha256: "1".repeat(64), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "scene-assessment-01" },
  { sceneId: "scene-02", sceneSha256: "2".repeat(64), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "scene-assessment-02" }
];
const base = {
  episodeId: "episode-01",
  expectedSceneIds: ["scene-01", "scene-02"],
  sceneEvidence,
  policy,
  findings: [
    { sceneId: "scene-01", sceneSha256: "1".repeat(64), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "scene-assessment-01", category: "hands", severity: "medium", confidence: 0.91, subject: "LEO", code: "HAND_FINGER_ARTIFACT" },
    { sceneId: "scene-01", sceneSha256: "1".repeat(64), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "scene-assessment-01", category: "neck", severity: "critical", confidence: 0.88, subject: "LUNA", code: "HEAD_NECK_MISMATCH" },
    { sceneId: "scene-02", sceneSha256: "2".repeat(64), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "scene-assessment-02", category: "lighting", severity: "high", confidence: 0.95, subject: "SCENE", code: "LIGHT_DIRECTION_MISMATCH" },
    { sceneId: "scene-02", sceneSha256: "2".repeat(64), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "scene-assessment-02", category: "motion", severity: "low", confidence: 0.55, subject: "BOTH", code: "MINOR_MOTION_JITTER" }
  ]
};

test("ranks critical and high defects and recommends targeted regeneration without authorizing it", () => {
  const report = prioritizeSceneDefects(base);
  assert.equal(report.accepted, true);
  assert.equal(report.status, "ACTION_REQUIRED");
  assert.equal(report.sceneResults[0].priority, "CRITICAL");
  assert.equal(report.sceneResults[0].defects[0].category, "neck");
  assert.equal(report.sceneResults[0].regenerationRecommended, true);
  assert.equal(report.sceneResults[1].priority, "HIGH");
  assert.equal(report.sceneResults[1].defectCount, 1);
  assert.equal(report.regenerationAuthorized, false);
  assert.equal(report.regenerationStarted, false);
  assert.equal(report.humanReviewRequired, true);
});

test("keeps medium and low findings in review and ignores low-confidence findings", () => {
  const report = prioritizeSceneDefects({
    ...base,
    findings: [
      { ...base.findings[0], severity: "medium", confidence: 0.8, code: "HAND_DETAIL_REVIEW" },
      { ...base.findings[2], severity: "high", confidence: 0.59, code: "LOW_CONFIDENCE_MOTION" }
    ]
  });
  assert.equal(report.sceneResults[0].status, "REVIEW");
  assert.equal(report.sceneResults[0].regenerationRecommended, false);
  assert.equal(report.sceneResults[1].status, "NO_CONFIRMED_DEFECT");
  assert.equal(report.status, "REVIEW");
});

test("returns a stable no-defect result for every expected scene", () => {
  const report = prioritizeSceneDefects({
    episodeId: "episode-01", expectedSceneIds: ["scene-01"], sceneEvidence: [sceneEvidence[0]], policy, findings: []
  });
  assert.equal(report.status, "NO_CONFIRMED_DEFECT");
  assert.equal(report.sceneResults[0].priority, "NONE");
  assert.equal(report.sceneResults[0].defectCount, 0);
});

test("rejects malformed or out-of-episode findings instead of silently assigning them", () => {
  for (const patch of [
    { sceneId: "unknown-scene" },
    { category: "identity-biometric" },
    { severity: "urgent" },
    { confidence: 1.1 },
    { code: "unsafe code!" },
    { subject: "UNKNOWN" }
  ]) {
    const report = prioritizeSceneDefects({
      ...base, findings: [{ ...base.findings[0], ...patch }]
    });
    assert.equal(report.accepted, false);
    assert.equal(report.code, "SCENE_DEFECT_FINDING_INVALID");
    assert.equal(report.regenerationAuthorized, false);
  }
});

test("rejects invalid episode manifests and excessive findings", () => {
  assert.equal(prioritizeSceneDefects({ episodeId: "", expectedSceneIds: ["x"], findings: [] }).code,
    "SCENE_DEFECT_INPUT_INVALID");
  assert.equal(prioritizeSceneDefects({
    episodeId: "episode-01", expectedSceneIds: ["x", "x"], findings: []
  }).code, "SCENE_DEFECT_INPUT_INVALID");
  assert.equal(prioritizeSceneDefects({
    episodeId: "episode-01", expectedSceneIds: ["x"], sceneEvidence: [{ sceneId: "x", sceneSha256: "3".repeat(64), providerId: "approved-test-provider", model: "mock-defect-model-v1", assessmentId: "x" }], policy, findings: new Array(1001).fill({})
  }).code, "SCENE_DEFECT_INPUT_INVALID");
});


test("requires explicit consent, transfer approval, license approval and provider/model allowlists", () => {
  for (const patch of [
    { enabled: false }, { consentConfirmed: false },
    { externalTransferApproved: false }, { providerLicenseApproved: false },
    { allowedProviderIds: [] }, { allowedModelIds: [] }
  ]) {
    const report = prioritizeSceneDefects({ ...base, policy: { ...policy, ...patch } });
    assert.equal(report.code, "SCENE_DEFECT_POLICY_NOT_APPROVED");
    assert.equal(report.regenerationAuthorized, false);
  }
});

test("rejects scene or finding evidence outside exact provider/model/digest provenance", () => {
  const wrongDigest = prioritizeSceneDefects({
    ...base, findings: [{ ...base.findings[0], sceneSha256: "9".repeat(64) }]
  });
  assert.equal(wrongDigest.code, "SCENE_DEFECT_FINDING_PROVENANCE_MISMATCH");

  const wrongProvider = prioritizeSceneDefects({
    ...base, sceneEvidence: [{ ...sceneEvidence[0], providerId: "unapproved" }, sceneEvidence[1]]
  });
  assert.equal(wrongProvider.code, "SCENE_DEFECT_SCENE_EVIDENCE_INVALID");

  const wrongAssessment = prioritizeSceneDefects({
    ...base, findings: [{ ...base.findings[0], assessmentId: "different-assessment" }]
  });
  assert.equal(wrongAssessment.code, "SCENE_DEFECT_FINDING_PROVENANCE_MISMATCH");
});


test("rejects reused assessment identifiers across different scenes", () => {
  const duplicateEvidence = [
    sceneEvidence[0],
    { ...sceneEvidence[1], assessmentId: sceneEvidence[0].assessmentId }
  ];
  const report = prioritizeSceneDefects({ ...base, sceneEvidence: duplicateEvidence });
  assert.equal(report.code, "SCENE_DEFECT_ASSESSMENT_REPLAYED");
  assert.equal(report.regenerationAuthorized, false);
});
