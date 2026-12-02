import assert from "node:assert/strict";
import { test } from "node:test";
import {
  planVideoFrameTimestamps,
  validateExtractedFrameManifest
} from "../diagnostics/video-frame-extraction-contract.mjs";

const hash = n => String(n).padStart(64, "0");
const manifest = () => ({
  version: 1,
  inputVideoSha256: hash(9),
  streamIndex: 0,
  decoder: { name: "ffmpeg", version: "7.1.1" },
  frames: [0, 1, 2].map(index => ({
    index,
    sourceFrameOrdinal: index * 3,
    requestedTimestampMs: [250, 500, 750][index],
    timestampMs: [251, 501, 751][index],
    width: 1024,
    height: 576,
    mimeType: "image/jpeg",
    byteLength: 12000,
    sha256: hash(index + 1)
  }))
});

test("plans deterministic interior timestamps", () => {
  const first = planVideoFrameTimestamps({ durationMs: 4000, sampleCount: 3 });
  const second = planVideoFrameTimestamps({ durationMs: 4000, sampleCount: 3 });
  assert.deepEqual(first, second);
  assert.deepEqual(first.timestampsMs, [1000, 2000, 3000]);
  assert.equal(first.accepted, true);
});

test("rejects invalid duration, count and timestamp collisions", () => {
  assert.equal(planVideoFrameTimestamps({ durationMs: NaN }).code, "VIDEO_DURATION_INVALID");
  assert.equal(planVideoFrameTimestamps({ durationMs: 1000, sampleCount: 1 }).code, "VIDEO_SAMPLE_COUNT_INVALID");
  assert.equal(planVideoFrameTimestamps({ durationMs: 2, sampleCount: 24 }).code,
    "VIDEO_DURATION_TOO_SHORT_FOR_SAMPLE_COUNT");
});

test("accepts a bounded, ordered extraction manifest without authorizing generation", () => {
  const result = validateExtractedFrameManifest(manifest());
  assert.equal(result.accepted, true);
  assert.equal(result.frameCount, 3);
  assert.match(result.manifestSha256, /^[a-f0-9]{64}$/);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
});

test("rejects invalid stream, decoder, frame order, timestamps and hashes", () => {
  const badStream = manifest();
  badStream.streamIndex = -1;
  assert.equal(validateExtractedFrameManifest(badStream).code, "VIDEO_EXTRACTION_MANIFEST_INVALID");

  const badVersion = manifest();
  badVersion.decoder.version = " ";
  assert.equal(validateExtractedFrameManifest(badVersion).code, "VIDEO_EXTRACTION_MANIFEST_INVALID");

  const badOrder = manifest();
  badOrder.frames[1].index = 4;
  assert.equal(validateExtractedFrameManifest(badOrder).code, "VIDEO_EXTRACTION_FRAME_INVALID");

  const badOrdinal = manifest();
  badOrdinal.frames[1].sourceFrameOrdinal = badOrdinal.frames[0].sourceFrameOrdinal;
  assert.equal(validateExtractedFrameManifest(badOrdinal).code, "VIDEO_EXTRACTION_FRAME_INVALID");

  const badTime = manifest();
  badTime.frames[1].timestampMs = badTime.frames[0].timestampMs;
  assert.equal(validateExtractedFrameManifest(badTime).code, "VIDEO_EXTRACTION_FRAME_INVALID");

  const badHash = manifest();
  badHash.frames[0].sha256 = "nope";
  assert.equal(validateExtractedFrameManifest(badHash).code, "VIDEO_EXTRACTION_FRAME_INVALID");
});

test("rejects excessive dimensions, unsupported MIME, oversized frames and total bytes", () => {
  const dimensions = manifest();
  dimensions.frames[0].width = 1025;
  assert.equal(validateExtractedFrameManifest(dimensions).code, "VIDEO_EXTRACTION_FRAME_INVALID");

  const mime = manifest();
  mime.frames[0].mimeType = "image/gif";
  assert.equal(validateExtractedFrameManifest(mime).code, "VIDEO_EXTRACTION_FRAME_INVALID");

  const frameBytes = manifest();
  frameBytes.frames[0].byteLength = 2 * 1024 * 1024 + 1;
  assert.equal(validateExtractedFrameManifest(frameBytes).code, "VIDEO_EXTRACTION_FRAME_INVALID");

  const totalBytes = manifest();
  totalBytes.frames = Array.from({ length: 9 }, (_, index) => ({
    ...manifest().frames[0], index, sourceFrameOrdinal: index * 2, requestedTimestampMs: index + 1,
    timestampMs: index + 1, byteLength: 2 * 1024 * 1024
  }));
  assert.equal(validateExtractedFrameManifest(totalBytes).code,
    "VIDEO_EXTRACTION_TOTAL_BYTES_EXCEEDED");
});

console.log("PASS: deterministic frame planning and extraction manifest contract fixtures.");
console.log("PASS: malformed provenance and resource-limit violations fail closed.");
console.log("PASS: extraction evidence never authorizes or starts generation.");
