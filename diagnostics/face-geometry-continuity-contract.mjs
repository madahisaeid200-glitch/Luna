import { digestSampledFrameManifest } from "./video-frame-manifest.mjs";
const SHA256 = /^[a-f0-9]{64}$/i;
const CHARACTERS = ["LUNA", "LEO"];
const GEOMETRY_KEYS = [
  "faceAspectRatio",
  "eyeSpacingRatio",
  "noseLengthRatio",
  "jawWidthRatio"
];

/**
 * Checks provider-reported, pose/expression-normalized facial geometry
 * continuity across digest-bound sampled frames. It does not inspect pixels,
 * compute landmarks, compare biometric identity, or authorize generation.
 *
 * Ratios must be normalized by a separately versioned provider pipeline.
 * Thresholds are conservative engineering defaults, not clinically or
 * scientifically calibrated identity thresholds.
 */
export function validateFaceGeometryContinuity({
  videoSha256,
  sampledFrames,
  evidence,
  policy,
  maxRatioDrift = 0.08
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
    return fail("FACE_GEOMETRY_VIDEO_DIGEST_INVALID");
  }
  if (!Array.isArray(sampledFrames) || sampledFrames.length < 2 ||
      sampledFrames.length > 120) {
    return fail("FACE_GEOMETRY_FRAME_SAMPLE_INVALID");
  }
  if (!Number.isFinite(maxRatioDrift) || maxRatioDrift <= 0 || maxRatioDrift > 0.08) {
    return fail("FACE_GEOMETRY_POLICY_INVALID");
  }
  if (!policy || policy.enabled !== true) return fail("FACE_GEOMETRY_QA_DISABLED");
  if (policy.consentConfirmed !== true) return fail("FACE_GEOMETRY_CONSENT_REQUIRED");
  if (policy.externalTransferApproved !== true) return fail("FACE_GEOMETRY_EXTERNAL_TRANSFER_NOT_APPROVED");
  if (policy.providerLicenseApproved !== true) return fail("FACE_GEOMETRY_PROVIDER_LICENSE_NOT_APPROVED");
  if (!Array.isArray(policy.allowedProviderIds) || policy.allowedProviderIds.length === 0 ||
      policy.allowedProviderIds.some(id => typeof id !== "string" || !id.trim())) {
    return fail("FACE_GEOMETRY_PROVIDER_ALLOWLIST_INVALID");
  }
  if (!Array.isArray(policy.allowedModelIds) || policy.allowedModelIds.length === 0 ||
      policy.allowedModelIds.some(id => typeof id !== "string" || !id.trim())) {
    return fail("FACE_GEOMETRY_MODEL_ALLOWLIST_INVALID");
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
      return fail("FACE_GEOMETRY_FRAME_PROVENANCE_INVALID", { framePosition: i });
    }
    frameIndexes.add(frame.index);
    previousIndex = frame.index;
    previousTimestamp = frame.timestampMs;
  }

  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence) ||
      evidence.videoSha256 !== videoSha256 ||
      typeof evidence.assessmentId !== "string" || !evidence.assessmentId.trim() ||
      typeof evidence.providerId !== "string" || !evidence.providerId.trim() ||
      !policy.allowedProviderIds.includes(evidence.providerId) ||
      typeof evidence.model !== "string" || !evidence.model.trim() ||
      !policy.allowedModelIds.includes(evidence.model) ||
      evidence.normalizationVersion !== "pose-expression-normalized-v1" ||
      !Array.isArray(evidence.frames) || evidence.frames.length !== sampledFrames.length) {
    return fail("FACE_GEOMETRY_EVIDENCE_INVALID");
  }

  const baselines = Object.fromEntries(CHARACTERS.map(character => [character, null]));
  const maxima = Object.fromEntries(CHARACTERS.map(character => [character, Object.fromEntries(GEOMETRY_KEYS.map(key => [key, 0]))]));

  for (let i = 0; i < sampledFrames.length; i++) {
    const source = sampledFrames[i];
    const row = evidence.frames[i];
    if (!row || row.index !== source.index || row.timestampMs !== source.timestampMs ||
        row.sha256 !== source.sha256) {
      return fail("FACE_GEOMETRY_FRAME_EVIDENCE_MISMATCH", { framePosition: i });
    }
    for (const character of CHARACTERS) {
      const face = row[character];
      if (!face || face.visible !== true || face.assessable !== true ||
          face.poseNormalized !== true || face.expressionNormalized !== true ||
          !Number.isFinite(face.detectionConfidence) ||
          face.detectionConfidence < 0.95 || face.detectionConfidence > 1 ||
          !face.geometry || typeof face.geometry !== "object" || Array.isArray(face.geometry)) {
        return fail("FACE_GEOMETRY_CHARACTER_UNASSESSABLE", { framePosition: i, character });
      }
      const values = {};
      for (const key of GEOMETRY_KEYS) {
        const value = face.geometry[key];
        if (!Number.isFinite(value) || value <= 0 || value > 2) {
          return fail("FACE_GEOMETRY_MEASUREMENT_INVALID", { framePosition: i, character, metric: key });
        }
        values[key] = value;
      }
      if (!baselines[character]) {
        baselines[character] = values;
      } else {
        for (const key of GEOMETRY_KEYS) {
          const drift = Math.abs(values[key] - baselines[character][key]);
          maxima[character][key] = Math.max(maxima[character][key], drift);
          if (drift > maxRatioDrift) {
            return fail("FACE_GEOMETRY_DRIFT_EXCEEDED", {
              framePosition: i, character, metric: key,
              drift: Number(drift.toFixed(5)), maxRatioDrift
            });
          }
        }
      }
    }
  }

  return {
    accepted: true,
    code: "FACE_GEOMETRY_CONTINUITY_EVIDENCE_ACCEPTED",
    assessmentId: evidence.assessmentId,
    providerId: evidence.providerId,
    model: evidence.model,
    normalizationVersion: evidence.normalizationVersion,
    videoSha256,
    sampledFrameCount: sampledFrames.length,
    sampledFramesDigest: digestSampledFrameManifest(sampledFrames),
    sampledFrameManifest: sampledFrames.map(({ index, timestampMs, sha256 }) => ({ index, timestampMs, sha256 })),
    maximumObservedRatioDrift: maxima,
    identityVerified: false,
    humanReviewRequired: true,
    interpretation: "Provider-reported normalized geometry continuity only; not face recognition, identity proof, or human approval.",
    generationAuthorized: false,
    generationStarted: false
  };
}
