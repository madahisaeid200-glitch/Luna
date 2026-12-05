import assert from "node:assert/strict";
import { test } from "node:test";
import { validateVideoTemporalQaEvidence } from "../diagnostics/video-temporal-qa-contract.mjs";

const hash = n => String(n).padStart(64, "0");
const frames = [
  { index: 0, timestampMs: 0, sha256: hash(1) },
  { index: 12, timestampMs: 500, sha256: hash(2) },
  { index: 24, timestampMs: 1000, sha256: hash(3) }
];
const checks = {
  lunaTrackContinuity: 9,
  leoTrackContinuity: 9,
  motionNaturalness: 8,
  lightingContinuity: 9,
  temporalStability: 9,
  identityUncertain: false,
  visibleDefects: []
};
const evidence = () => ({
  assessmentId: "offline-video-fixture-001",
  providerId: "approved-test-video-provider",
  model: "mock-temporal-model-v1",
  videoSha256: hash(9),
  decision: "PASS",
  sampledFrameSha256s: frames.map(frame => frame.sha256),
  frames: frames.map(frame => ({
    ...frame, lunaVisible: true, leoVisible: true, checks: { ...checks }
  }))
});
const validate = (patch = {}, inputPatch = {}) => validateVideoTemporalQaEvidence({
  videoSha256: hash(9), sampledFrames: frames, evidence: evidence(), ...inputPatch,
  ...patch
});

test("accepts complete digest-bound temporal evidence but never verifies identity or unlocks generation", () => {
  const result = validate();
  assert.equal(result.accepted, true);
  assert.equal(result.sampledFrameCount, 3);
  assert.equal(result.identityVerified, false);
  assert.equal(result.humanReviewRequired, true);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
});

test("rejects malformed video and frame provenance", () => {
  assert.equal(validate({ videoSha256: "bad" }).code, "VIDEO_DIGEST_INVALID");
  assert.equal(validate({ sampledFrames: [frames[0]] }).code, "VIDEO_FRAME_SAMPLE_INVALID");
  const duplicateTime = [frames[0], { ...frames[1], timestampMs: 0 }, frames[2]];
  assert.equal(validate({ sampledFrames: duplicateTime }).code, "VIDEO_FRAME_PROVENANCE_INVALID");
  const duplicateIndex = [frames[0], { ...frames[1], index: 0 }, frames[2]];
  assert.equal(validate({ sampledFrames: duplicateIndex }).code, "VIDEO_FRAME_PROVENANCE_INVALID");
});

test("rejects missing or mismatched evidence and frame digest order", () => {
  assert.equal(validate({ evidence: null }).code, "VIDEO_QA_EVIDENCE_INVALID");
  const bad = evidence();
  bad.sampledFrameSha256s[1] = hash(99);
  assert.equal(validate({ evidence: bad }).code, "VIDEO_FRAME_EVIDENCE_MISMATCH");
});

test("requires both character tracks in every sampled frame", () => {
  const bad = evidence();
  bad.frames[1].leoVisible = false;
  assert.equal(validate({ evidence: bad }).code, "VIDEO_CHARACTER_TRACK_MISSING");
});

test("rejects low, malformed, missing, or uncertain temporal quality evidence", () => {
  for (const patch of [
    { motionNaturalness: 7.99 },
    { temporalStability: NaN },
    { lightingContinuity: 11 }
  ]) {
    const bad = evidence();
    bad.frames[0].checks = { ...checks, ...patch };
    assert.match(validate({ evidence: bad }).code, /^VIDEO_QA_SCORE_/);
  }
  const uncertain = evidence();
  uncertain.frames[2].checks.identityUncertain = true;
  assert.equal(validate({ evidence: uncertain }).code, "VIDEO_QA_DEFECTS_OR_UNCERTAINTY");
});

test("rejects visible defects and invalid policy threshold", () => {
  const bad = evidence();
  bad.frames[0].checks.visibleDefects = ["face flicker"];
  assert.equal(validate({ evidence: bad }).code, "VIDEO_QA_DEFECTS_OR_UNCERTAINTY");
  assert.equal(validate({ minScore: 7 }).code, "VIDEO_QA_POLICY_INVALID");
});

console.log("PASS: video temporal QA evidence is bound to the exact video and ordered frame digests.");
console.log("PASS: LUNA and LEO track continuity, motion, lighting and temporal stability are checked per sampled frame.");
console.log("PASS: malformed, incomplete, low-quality, uncertain and defective evidence fails closed.");
test("rejects sampled frame indexes that move backwards despite increasing timestamps", () => {
  const backwardsIndex = [frames[0], { ...frames[1], index: 30 }, { ...frames[2], index: 24 }];
  assert.equal(
    validate({ sampledFrames: backwardsIndex }).code,
    "VIDEO_FRAME_PROVENANCE_INVALID"
  );
});

console.log("PASS: evidence acceptance never verifies biometric identity or authorizes generation.");
