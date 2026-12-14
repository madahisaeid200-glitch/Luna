import assert from "node:assert/strict";
import { test } from "node:test";
import { validateFaceGeometryContinuity } from "../diagnostics/face-geometry-continuity-contract.mjs";

const hash = n => String(n).padStart(64, "0");
const frames = [
  { index: 0, timestampMs: 0, sha256: hash(1) },
  { index: 12, timestampMs: 500, sha256: hash(2) },
  { index: 24, timestampMs: 1000, sha256: hash(3) }
];
const geometry = {
  faceAspectRatio: 0.82,
  eyeSpacingRatio: 0.38,
  noseLengthRatio: 0.31,
  jawWidthRatio: 0.72
};
const face = (patch = {}) => ({
  visible: true, assessable: true, poseNormalized: true, expressionNormalized: true,
  detectionConfidence: 0.99, geometry: { ...geometry }, ...patch
});
const policy = {
  enabled: true,
  consentConfirmed: true,
  externalTransferApproved: true,
  providerLicenseApproved: true,
  allowedProviderIds: ["approved-test-geometry-provider"],
  allowedModelIds: ["mock-normalized-landmark-model-v1"]
};
const evidence = () => ({
  assessmentId: "offline-face-geometry-fixture",
  providerId: "approved-test-geometry-provider",
  model: "mock-normalized-landmark-model-v1",
  normalizationVersion: "pose-expression-normalized-v1",
  videoSha256: hash(9),
  frames: frames.map(frame => ({
    ...frame, LUNA: face(), LEO: face()
  }))
});
const validate = (patch = {}, inputPatch = {}) => validateFaceGeometryContinuity({
  videoSha256: hash(9), sampledFrames: frames, evidence: evidence(), policy,
  ...inputPatch, ...patch
});

test("accepts bounded per-character geometry continuity without claiming identity verification", () => {
  const result = validate();
  assert.equal(result.accepted, true);
  assert.equal(result.sampledFrameCount, 3);
  assert.equal(result.identityVerified, false);
  assert.equal(result.humanReviewRequired, true);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
});

test("rejects negative sampled frame timestamps", () => {
  const negativeTimestamp = [{ ...frames[0], timestampMs: -1 }, frames[1], frames[2]];
  assert.equal(
    validate({}, { sampledFrames: negativeTimestamp }).code,
    "FACE_GEOMETRY_FRAME_PROVENANCE_INVALID"
  );
});

test("rejects duplicate sampled frame indexes", () => {
  const duplicateIndex = [frames[0], { ...frames[1], index: 0 }, frames[2]];
  assert.equal(validate({}, { sampledFrames: duplicateIndex }).code, "FACE_GEOMETRY_FRAME_PROVENANCE_INVALID");
});

test("tracks LUNA and LEO independently and rejects excessive facial ratio drift", () => {
  const bad = evidence();
  bad.frames[2].LEO.geometry.eyeSpacingRatio += 0.081;
  const result = validate({ evidence: bad });
  assert.equal(result.code, "FACE_GEOMETRY_DRIFT_EXCEEDED");
  assert.equal(result.character, "LEO");
  assert.equal(result.metric, "eyeSpacingRatio");
});

test("rejects uncertain, occluded, low-confidence or unnormalized face observations", () => {
  for (const patch of [
    { visible: false },
    { assessable: false },
    { poseNormalized: false },
    { expressionNormalized: false },
    { detectionConfidence: 0.8 }
  ]) {
    const bad = evidence();
    bad.frames[1].LUNA = face(patch);
    assert.equal(validate({ evidence: bad }).code, "FACE_GEOMETRY_CHARACTER_UNASSESSABLE");
  }
});

test("rejects malformed geometry and frame digest mismatches", () => {
  const badMetric = evidence();
  badMetric.frames[1].LEO.geometry.noseLengthRatio = NaN;
  assert.equal(validate({ evidence: badMetric }).code, "FACE_GEOMETRY_MEASUREMENT_INVALID");
  const badDigest = evidence();
  badDigest.frames[1].sha256 = hash(99);
  assert.equal(validate({ evidence: badDigest }).code, "FACE_GEOMETRY_FRAME_EVIDENCE_MISMATCH");
});

test("rejects unknown normalization version and unsafe thresholds", () => {
  const bad = evidence();
  bad.normalizationVersion = "unknown";
  assert.equal(validate({ evidence: bad }).code, "FACE_GEOMETRY_EVIDENCE_INVALID");
  assert.equal(validate({ maxRatioDrift: 0.2 }).code, "FACE_GEOMETRY_POLICY_INVALID");
});

console.log("PASS: LUNA and LEO facial geometry evidence is assessed independently across exact sampled frames.");
console.log("PASS: pose/expression-normalized ratio drift, confidence and frame provenance are validated.");
console.log("PASS: uncertainty, occlusion, malformed geometry and excessive drift fail closed.");
test("rejects sampled frame indexes that move backwards in timeline order", () => {
  const backwardsIndex = [frames[0], { ...frames[1], index: 30 }, { ...frames[2], index: 24 }];
  assert.equal(
    validate({}, { sampledFrames: backwardsIndex }).code,
    "FACE_GEOMETRY_FRAME_PROVENANCE_INVALID"
  );
});

console.log("PASS: geometry continuity is not identity verification and never unlocks generation.");


test("requires explicit consent, transfer and provider license approval", () => {
  for (const patch of [
    { enabled: false },
    { consentConfirmed: false },
    { externalTransferApproved: false },
    { providerLicenseApproved: false }
  ]) {
    const result = validate({}, { policy: { ...policy, ...patch } });
    assert.equal(result.accepted, false);
    assert.equal(result.identityVerified, false);
    assert.equal(result.generationAuthorized, false);
  }
});

test("rejects provider or model evidence outside explicit allowlists", () => {
  const unknownProvider = evidence();
  unknownProvider.providerId = "unapproved-provider";
  assert.equal(validate({ evidence: unknownProvider }).code, "FACE_GEOMETRY_EVIDENCE_INVALID");

  const unknownModel = evidence();
  unknownModel.model = "unapproved-model";
  assert.equal(validate({ evidence: unknownModel }).code, "FACE_GEOMETRY_EVIDENCE_INVALID");
});

console.log("PASS: face geometry evidence requires consent, transfer/license approval and allowlisted provider/model.");


test("fails closed when face-geometry policy is missing, disabled or lacks approvals", () => {
  assert.equal(validate({}, { policy: null }).code, "FACE_GEOMETRY_QA_DISABLED");
  for (const [field, value, expected] of [
    ["enabled", false, "FACE_GEOMETRY_QA_DISABLED"],
    ["consentConfirmed", false, "FACE_GEOMETRY_CONSENT_REQUIRED"],
    ["externalTransferApproved", false, "FACE_GEOMETRY_EXTERNAL_TRANSFER_NOT_APPROVED"],
    ["providerLicenseApproved", false, "FACE_GEOMETRY_PROVIDER_LICENSE_NOT_APPROVED"]
  ]) {
    assert.equal(validate({}, { policy: { ...policy, [field]: value } }).code, expected);
  }
  assert.equal(validate({}, { policy: { ...policy, allowedProviderIds: [] } }).code,
    "FACE_GEOMETRY_PROVIDER_ALLOWLIST_INVALID");
  assert.equal(validate({}, { policy: { ...policy, allowedModelIds: [] } }).code,
    "FACE_GEOMETRY_MODEL_ALLOWLIST_INVALID");
});

console.log("PASS: missing consent or provider approvals cannot accept facial geometry evidence.");
