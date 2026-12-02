import { createHash } from "node:crypto";

const SHA256 = /^[a-f0-9]{64}$/i;
const MAX_FRAMES = 24;
const MAX_LONG_EDGE = 1024;
const MAX_FRAME_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_FRAME_BYTES = 16 * 1024 * 1024;
const MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Creates deterministic interior seek targets. These are requests to the
 * decoder, not evidence timestamps; the manifest must store decoder PTS.
 */
export function planVideoFrameTimestamps({ durationMs, sampleCount = 12 } = {}) {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return { accepted: false, code: "VIDEO_DURATION_INVALID", timestampsMs: [] };
  }
  if (!Number.isSafeInteger(sampleCount) || sampleCount < 2 || sampleCount > MAX_FRAMES) {
    return { accepted: false, code: "VIDEO_SAMPLE_COUNT_INVALID", timestampsMs: [] };
  }
  const timestampsMs = Array.from({ length: sampleCount }, (_, i) =>
    Math.round(((i + 1) * durationMs) / (sampleCount + 1))
  );
  if (timestampsMs.some((value, i) => value <= 0 || value >= durationMs ||
      (i > 0 && value <= timestampsMs[i - 1]))) {
    return { accepted: false, code: "VIDEO_DURATION_TOO_SHORT_FOR_SAMPLE_COUNT", timestampsMs: [] };
  }
  return { accepted: true, code: "VIDEO_SAMPLE_PLAN_ACCEPTED", timestampsMs };
}

/**
 * Validates extraction provenance metadata only. It does not decode media,
 * inspect pixels, identify characters, assess quality, or authorize generation.
 */
export function validateExtractedFrameManifest(manifest = {}) {
  const fail = code => ({
    accepted: false,
    code,
    generationAuthorized: false,
    generationStarted: false
  });

  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest) ||
      manifest.version !== 1 ||
      typeof manifest.inputVideoSha256 !== "string" ||
      !SHA256.test(manifest.inputVideoSha256) ||
      !Number.isSafeInteger(manifest.streamIndex) || manifest.streamIndex < 0 ||
      !manifest.decoder || typeof manifest.decoder !== "object" ||
      manifest.decoder.name !== "ffmpeg" ||
      typeof manifest.decoder.version !== "string" || !manifest.decoder.version.trim() ||
      !Array.isArray(manifest.frames) ||
      manifest.frames.length < 2 || manifest.frames.length > MAX_FRAMES) {
    return fail("VIDEO_EXTRACTION_MANIFEST_INVALID");
  }

  let previousTimestamp = -1;
  let previousSourceOrdinal = -1;
  let totalBytes = 0;
  for (let i = 0; i < manifest.frames.length; i++) {
    const frame = manifest.frames[i];
    if (!frame || frame.index !== i ||
        !Number.isSafeInteger(frame.sourceFrameOrdinal) || frame.sourceFrameOrdinal < 0 ||
        frame.sourceFrameOrdinal <= previousSourceOrdinal ||
        !Number.isSafeInteger(frame.requestedTimestampMs) ||
        frame.requestedTimestampMs <= 0 ||
        !Number.isFinite(frame.timestampMs) || frame.timestampMs < 0 ||
        frame.timestampMs <= previousTimestamp ||
        !Number.isSafeInteger(frame.width) || frame.width < 1 ||
        !Number.isSafeInteger(frame.height) || frame.height < 1 ||
        Math.max(frame.width, frame.height) > MAX_LONG_EDGE ||
        !MIME_TYPES.has(frame.mimeType) ||
        !Number.isSafeInteger(frame.byteLength) || frame.byteLength < 1 ||
        frame.byteLength > MAX_FRAME_BYTES ||
        typeof frame.sha256 !== "string" || !SHA256.test(frame.sha256)) {
      return fail("VIDEO_EXTRACTION_FRAME_INVALID");
    }
    previousTimestamp = frame.timestampMs;
    previousSourceOrdinal = frame.sourceFrameOrdinal;
    totalBytes += frame.byteLength;
    if (totalBytes > MAX_TOTAL_FRAME_BYTES) {
      return fail("VIDEO_EXTRACTION_TOTAL_BYTES_EXCEEDED");
    }
  }

  const canonical = {
    version: manifest.version,
    inputVideoSha256: manifest.inputVideoSha256.toLowerCase(),
    streamIndex: manifest.streamIndex,
    decoder: { name: manifest.decoder.name, version: manifest.decoder.version },
    frames: manifest.frames.map(frame => ({
      index: frame.index,
      sourceFrameOrdinal: frame.sourceFrameOrdinal,
      requestedTimestampMs: frame.requestedTimestampMs,
      timestampMs: frame.timestampMs,
      width: frame.width,
      height: frame.height,
      mimeType: frame.mimeType,
      byteLength: frame.byteLength,
      sha256: frame.sha256.toLowerCase()
    }))
  };
  const manifestSha256 = createHash("sha256")
    .update(JSON.stringify(canonical))
    .digest("hex");

  return {
    accepted: true,
    code: "VIDEO_EXTRACTION_MANIFEST_ACCEPTED",
    manifestSha256,
    inputVideoSha256: canonical.inputVideoSha256,
    streamIndex: canonical.streamIndex,
    decoder: canonical.decoder,
    frameCount: canonical.frames.length,
    totalFrameBytes: totalBytes,
    generationAuthorized: false,
    generationStarted: false
  };
}
