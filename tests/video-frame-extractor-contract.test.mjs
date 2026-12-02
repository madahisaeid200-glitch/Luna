import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { extractVideoFrames } from "../diagnostics/video-frame-extractor.mjs";
import { validateExtractedFrameManifest } from "../diagnostics/video-frame-extraction-contract.mjs";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=",
  "base64"
);

function mockedRunner(binary, args) {
  const child = new EventEmitter();
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  child.kill = () => true;
  queueMicrotask(() => {
    let output;
    if (binary === "ffprobe" && args.includes("-show_frames")) {
      output = JSON.stringify({ frames: [
        { best_effort_timestamp_time: "0.000000" },
        { best_effort_timestamp_time: "0.900000" },
        { best_effort_timestamp_time: "1.900000" },
        { best_effort_timestamp_time: "2.900000" }
      ] });
    } else if (binary === "ffprobe") {
      output = JSON.stringify({ streams: [
        { index: 0, codec_name: "h264", width: 1280, height: 720 }
      ], format: { duration: "4.0" } });
    } else {
      output = png;
    }
    child.stdout.end(output);
    child.stderr.end();
    setImmediate(() => child.emit("close", 0));
  });
  return child;
}

test("extractor emits the downstream validator's exact manifest shape", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "luna-video-extractor-"));
  const inputPath = path.join(directory, "fixture.mp4");
  await writeFile(inputPath, Buffer.from("synthetic-input-video"));
  try {
    const result = await extractVideoFrames({
      inputPath,
      sampleCount: 3,
      runner: mockedRunner,
      toolchainVersion: "ffmpeg 7.1.1 test fixture"
    });
    const validation = validateExtractedFrameManifest(result.extractionManifest);
    assert.equal(validation.accepted, true, validation.code);
    assert.equal(validation.frameCount, 3);
    assert.deepEqual(result.extractionManifest.frames.map(frame => frame.requestedTimestampMs), [1000, 2000, 3000]);
    assert.deepEqual(result.extractionManifest.frames.map(frame => frame.timestampMs), [900, 1900, 2900]);
    assert.deepEqual(result.extractionManifest.frames.map(frame => frame.index), [0, 1, 2]);
    assert.deepEqual(result.extractionManifest.frames.map(frame => frame.sourceFrameOrdinal), [1, 2, 3]);
    assert.equal(result.extractionManifest.streamIndex, 0);
    assert.equal(result.extractionManifest.decoder.name, "ffmpeg");
    assert.equal(result.extractionManifestSha256.length, 64);
    assert.equal(result.sampledFrames.length, 3);
    assert.equal(validation.generationAuthorized, false);
    assert.equal(validation.generationStarted, false);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

console.log("PASS: mocked extractor output matches the downstream manifest contract.");
console.log("PASS: requested targets remain distinct from decoder-reported timestamps.");
console.log("PASS: extraction evidence never authorizes or starts generation.");
