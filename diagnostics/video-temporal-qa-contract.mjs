import { digestSampledFrameManifest } from "./video-frame-manifest.mjs";
const SHA256 = /^[a-f0-9]{64}$/i;
const QUALITY_KEYS = [
  "lunaTrackContinuity",
  "leoTrackContinuity",
  "motionNaturalness",
  "lightingContinuity",
  "temporalStability"
];

/**
 * Validates provider-reported temporal QA evidence for a video and its sampled
 * frames. This is an offline evidence-contract validator, not a video decoder,
 * vision model, biometric verifier, or generation authorization mechanism.
 */
export function validateVideoTemporalQaEvidence({
  videoSha256,
  sampledFrames,
  evidence,
  minScore = 8
} = {}) {
  const fail = (code, details = {}) => ({
    accepted: false,
    code,
    identityVerified: false,
    humanReviewRequired: true,
    generationAuthorized: false,
    generationStarted: false,
    ...details
  });

  if (typeof videoSha256 !== "string" || !SHA256.test(videoSha256)) {
    return fail("VIDEO_DIGEST_INVALID");
  }
  if (!Array.isArray(sampledFrames) || sampledFrames.length < 2 ||
      sampledFrames.length > 120) {
    return fail("VIDEO_FRAME_SAMPLE_INVALID");
  }
  if (!Number.isFinite(minScore) || minScore < 8 || minScore > 10) {
    return fail("VIDEO_QA_POLICY_INVALID");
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
      return fail("VIDEO_FRAME_PROVENANCE_INVALID", { framePosition: i });
    }
    frameIndexes.add(frame.index);
    previousIndex = frame.index;
    previousTimestamp = frame.timestampMs;
  }

  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence) ||
      evidence.videoSha256 !== videoSha256 ||
      typeof evidence.assessmentId !== "string" || !evidence.assessmentId.trim() ||
      typeof evidence.providerId !== "string" || !evidence.providerId.trim() ||
      typeof evidence.model !== "string" || !evidence.model.trim() ||
      evidence.decision !== "PASS" ||
      !Array.isArray(evidence.sampledFrameSha256s) ||
      evidence.sampledFrameSha256s.length !== sampledFrames.length ||
      !Array.isArray(evidence.frames) || evidence.frames.length !== sampledFrames.length) {
    return fail("VIDEO_QA_EVIDENCE_INVALID");
  }

  for (let i = 0; i < sampledFrames.length; i++) {
    const sourceFrame = sampledFrames[i];
    const frameEvidence = evidence.frames[i];
    if (!frameEvidence || frameEvidence.index !== sourceFrame.index ||
        frameEvidence.timestampMs !== sourceFrame.timestampMs ||
        evidence.sampledFrameSha256s[i] !== sourceFrame.sha256 ||
        frameEvidence.sha256 !== sourceFrame.sha256) {
      return fail("VIDEO_FRAME_EVIDENCE_MISMATCH", { framePosition: i });
    }
    if (frameEvidence.lunaVisible !== true || frameEvidence.leoVisible !== true) {
      return fail("VIDEO_CHARACTER_TRACK_MISSING", { framePosition: i });
    }
    if (!frameEvidence.checks || typeof frameEvidence.checks !== "object" ||
        Array.isArray(frameEvidence.checks)) {
      return fail("VIDEO_FRAME_CHECKS_INVALID", { framePosition: i });
    }
    for (const key of QUALITY_KEYS) {
      const score = frameEvidence.checks[key];
      if (!Number.isFinite(score) || score < 0 || score > 10) {
        return fail("VIDEO_QA_SCORE_INVALID", { framePosition: i, check: key });
      }
      if (score < minScore) {
        return fail("VIDEO_QA_SCORE_BELOW_THRESHOLD", {
          framePosition: i, check: key, score
        });
      }
    }
    if (!Array.isArray(frameEvidence.checks.visibleDefects) ||
        frameEvidence.checks.visibleDefects.length !== 0 ||
        frameEvidence.checks.identityUncertain !== false) {
      return fail("VIDEO_QA_DEFECTS_OR_UNCERTAINTY", { framePosition: i });
    }
  }

  return {
    accepted: true,
    code: "VIDEO_TEMPORAL_QA_EVIDENCE_ACCEPTED",
    assessmentId: evidence.assessmentId,
    providerId: evidence.providerId,
    model: evidence.model,
    videoSha256,
    sampledFrameCount: sampledFrames.length,
    sampledFramesDigest: digestSampledFrameManifest(sampledFrames),
    sampledFrameManifest: sampledFrames.map(({ index, timestampMs, sha256 }) => ({ index, timestampMs, sha256 })),
    identityVerified: false,
    humanReviewRequired: true,
    interpretation: "Provider-reported temporal evidence only; not biometric identity proof or human approval.",
    generationAuthorized: false,
    generationStarted: false
  };
}
