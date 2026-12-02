import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { extractVideoFrames } from "../diagnostics/video-frame-extractor.mjs";
import { validateExtractedFrameManifest } from "../diagnostics/video-frame-extraction-contract.mjs";

function run(binary, args) {
  const result = spawnSync(binary, args, {
    shell: false,
    encoding: "utf8",
    timeout: 30000,
    maxBuffer: 4 * 1024 * 1024
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(
    binary + " failed (" + result.status + "): " + String(result.stderr).slice(0, 1000)
  );
  return result.stdout;
}

test("real FFmpeg decodes a generated synthetic clip into digest-bound frames", async () => {
  const version = run("ffmpeg", ["-version"]).split("\n")[0].trim();
  assert.match(version, /^ffmpeg version /);
  const directory = await mkdtemp(path.join(os.tmpdir(), "luna-ffmpeg-smoke-"));
  const inputPath = path.join(directory, "synthetic.mp4");
  try {
    run("ffmpeg", [
      "-hide_banner", "-loglevel", "error", "-f", "lavfi",
      "-i", "testsrc2=size=320x180:rate=10:duration=4",
      "-an", "-c:v", "mpeg4", "-q:v", "5", "-pix_fmt", "yuv420p",
      "-y", inputPath
    ]);
    const result = await extractVideoFrames({
      inputPath,
      sampleCount: 4,
      ffmpegPath: "ffmpeg",
      ffprobePath: "ffprobe",
      toolchainVersion: version
    });
    const validation = validateExtractedFrameManifest(result.extractionManifest);
    assert.equal(validation.accepted, true, validation.code);
    assert.equal(validation.frameCount, 4);
    assert.equal(result.extractionManifest.decoder.version, version);
    assert.equal(result.extractionManifestSha256, createHash("sha256")
      .update(JSON.stringify(result.extractionManifest)).digest("hex"));
    assert.equal(result.videoSha256, createHash("sha256")
      .update(await (await import("node:fs/promises")).readFile(inputPath)).digest("hex"));
    assert.equal(result.sampledFrames.length, 4);
    let previous = -1;
    for (let i = 0; i < result.sampledFrames.length; i++) {
      const frame = result.sampledFrames[i];
      const manifestFrame = result.extractionManifest.frames[i];
      assert.equal(frame.mimeType, "image/png");
      assert.ok(frame.width > 0 && frame.height > 0);
      assert.ok(Math.max(frame.width, frame.height) <= 1024);
      assert.ok(frame.timestampMs > previous);
      previous = frame.timestampMs;
      assert.equal(frame.bytes.length, manifestFrame.byteLength);
      assert.equal(createHash("sha256").update(frame.bytes).digest("hex"), manifestFrame.sha256);
      assert.equal(frame.sha256, manifestFrame.sha256);
      assert.equal(frame.index, i);
      assert.equal(frame.sourceFrameOrdinal, manifestFrame.sourceFrameOrdinal);
    }
    assert.equal(validation.generationAuthorized, false);
    assert.equal(validation.generationStarted, false);
    console.log("REAL_FFMPEG_VERSION:", version);
    console.log("REAL_FFMPEG_FRAME_COUNT:", result.sampledFrames.length);
    console.log("REAL_FFMPEG_MANIFEST_SHA256:", result.extractionManifestSha256);
    console.log("REAL_FFMPEG_GENERATION_AUTHORIZED: false");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
