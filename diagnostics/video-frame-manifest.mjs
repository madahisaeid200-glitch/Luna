import { createHash } from "node:crypto";

/**
 * Stable digest of the ordered sampled-frame manifest.
 * Only index, timestamp and content digest are included; callers must validate
 * each field before using this fingerprint as provenance evidence.
 */
export function digestSampledFrameManifest(sampledFrames) {
  const canonical = sampledFrames.map(frame => [
    frame.index,
    frame.timestampMs,
    frame.sha256.toLowerCase()
  ]);
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}
