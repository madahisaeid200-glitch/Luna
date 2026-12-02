import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { lstat } from "node:fs/promises";
import path from "node:path";

const LIMITS = Object.freeze({
  maxInputBytes: 100 * 1024 * 1024,
  maxTotalFrameBytes: 16 * 1024 * 1024,
  maxDurationSeconds: 60,
  maxFrames: 24,
  maxLongEdge: 1024,
  maxFrameBytes: 2 * 1024 * 1024,
  maxProbeBytes: 2 * 1024 * 1024,
  timeoutMs: 15_000
});
const SHA256 = /^[a-f0-9]{64}$/i;

function runProcess(binary, args, { timeoutMs, maxStdoutBytes, maxStderrBytes, runner = spawn } = {}) {
  return new Promise((resolve, reject) => {
    const child = runner(binary, args, { shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const stdout = [];
    const stderr = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value);
    };
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish(new Error("VIDEO_PROCESS_TIMEOUT"));
    }, timeoutMs);
    child.stdout.on("data", chunk => {
      stdoutBytes += chunk.length;
      if (stdoutBytes > maxStdoutBytes) {
        child.kill("SIGKILL");
        finish(new Error("VIDEO_PROCESS_STDOUT_LIMIT"));
      } else stdout.push(chunk);
    });
    child.stderr.on("data", chunk => {
      stderrBytes += chunk.length;
      if (stderrBytes > maxStderrBytes) {
        child.kill("SIGKILL");
        finish(new Error("VIDEO_PROCESS_STDERR_LIMIT"));
      } else stderr.push(chunk);
    });
    child.once("error", () => finish(new Error("VIDEO_PROCESS_START_FAILED")));
    child.once("close", code => {
      if (code !== 0) return finish(new Error("VIDEO_PROCESS_FAILED"));
      finish(null, { stdout: Buffer.concat(stdout), stderr: Buffer.concat(stderr) });
    });
  });
}

function parseProbe(stdout) {
  let parsed;
  try { parsed = JSON.parse(stdout.toString("utf8")); }
  catch { throw new Error("VIDEO_PROBE_JSON_INVALID"); }
  const streams = parsed?.streams;
  const duration = Number(parsed?.format?.duration);
  if (!Array.isArray(streams) || streams.length !== 1 ||
      !Number.isSafeInteger(streams[0].index) || streams[0].index < 0 ||
      typeof streams[0].codec_name !== "string" ||
      !Number.isSafeInteger(streams[0].width) || streams[0].width < 1 ||
      !Number.isSafeInteger(streams[0].height) || streams[0].height < 1 ||
      !Number.isFinite(duration) || duration <= 0 || duration > LIMITS.maxDurationSeconds) {
    throw new Error("VIDEO_METADATA_REJECTED");
  }
  return { stream: streams[0], duration };
}

function parseFrames(stdout, durationSeconds) {
  let parsed;
  try { parsed = JSON.parse(stdout.toString("utf8")); }
  catch { throw new Error("VIDEO_FRAMES_JSON_INVALID"); }
  if (!Array.isArray(parsed?.frames) || parsed.frames.length < 2) {
    throw new Error("VIDEO_FRAME_INDEX_EMPTY");
  }
  const timestamps = parsed.frames.map(frame => Number(frame.best_effort_timestamp_time));
  let previous = -1;
  for (const timestamp of timestamps) {
    if (!Number.isFinite(timestamp) || timestamp < 0 || timestamp >= durationSeconds || timestamp <= previous) {
      throw new Error("VIDEO_FRAME_TIMESTAMPS_INVALID");
    }
    previous = timestamp;
  }
  return timestamps;
}

function chooseFrameOrdinals(timestamps, count, durationSeconds) {
  if (!Number.isSafeInteger(count) || count < 2 || count > LIMITS.maxFrames) {
    throw new Error("VIDEO_SAMPLE_COUNT_INVALID");
  }
  if (timestamps.length < count) throw new Error("VIDEO_FRAME_SAMPLE_UNAVAILABLE");
  const selected = [];
  for (let i = 0; i < count; i++) {
    const requestedTimestampMs = Math.round(((i + 1) * durationSeconds * 1000) / (count + 1));
    let bestIndex = -1;
    let bestDistance = Infinity;
    for (let index = 0; index < timestamps.length; index++) {
      const distance = Math.abs(timestamps[index] * 1000 - requestedTimestampMs);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    }
    selected.push({ index: bestIndex, requestedTimestampMs });
  }
  const indexes = selected.map(frame => frame.index);
  if (new Set(indexes).size !== count ||
      indexes.some((value, index) => index > 0 && value <= indexes[index - 1])) {
    throw new Error("VIDEO_SAMPLE_ORDINALS_INVALID");
  }
  return selected;
}

function pngDimensions(bytes) {
  if (bytes.length < 24 || bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
      bytes.toString("ascii", 12, 16) !== "IHDR") throw new Error("VIDEO_FRAME_PNG_INVALID");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

/**
 * Offline, bounded FFmpeg extraction. Returns ephemeral PNG buffers and a
 * digest-bound manifest; it never uploads frames or calls a vision provider.
 */
export async function extractVideoFrames({
  inputPath,
  sampleCount = 12,
  ffmpegPath = "ffmpeg",
  ffprobePath = "ffprobe",
  runner = spawn,
  toolchainVersion = "caller-must-record-pinned-version"
} = {}) {
  if (typeof inputPath !== "string" || !path.isAbsolute(inputPath)) {
    throw new Error("VIDEO_INPUT_PATH_INVALID");
  }
  if (!Number.isSafeInteger(sampleCount) || sampleCount < 2 || sampleCount > LIMITS.maxFrames) {
    throw new Error("VIDEO_SAMPLE_COUNT_INVALID");
  }
  const stat = await lstat(inputPath).catch(() => null);
  if (!stat?.isFile() || stat.isSymbolicLink() || stat.size < 1 || stat.size > LIMITS.maxInputBytes) {
    throw new Error("VIDEO_INPUT_FILE_REJECTED");
  }
  if (typeof toolchainVersion !== "string" || !toolchainVersion.trim() ||
      toolchainVersion === "caller-must-record-pinned-version") {
    throw new Error("VIDEO_TOOLCHAIN_VERSION_REQUIRED");
  }
  const inputDigest = createHash("sha256");
  const { readFile } = await import("node:fs/promises");
  const inputBytes = await readFile(inputPath);
  inputDigest.update(inputBytes);
  const videoSha256 = inputDigest.digest("hex");

  const probe = await runProcess(ffprobePath, [
    "-v", "error", "-select_streams", "v", "-show_entries",
    "stream=index,codec_name,width,height:format=duration", "-of", "json", inputPath
  ], { timeoutMs: LIMITS.timeoutMs, maxStdoutBytes: LIMITS.maxProbeBytes, maxStderrBytes: 16_384, runner });
  const metadata = parseProbe(probe.stdout);
  const frameProbe = await runProcess(ffprobePath, [
    "-v", "error", "-select_streams", "v:0", "-show_frames",
    "-show_entries", "frame=best_effort_timestamp_time", "-of", "json", inputPath
  ], { timeoutMs: LIMITS.timeoutMs, maxStdoutBytes: LIMITS.maxProbeBytes, maxStderrBytes: 16_384, runner });
  const timestamps = parseFrames(frameProbe.stdout, metadata.duration);
  const ordinals = chooseFrameOrdinals(timestamps, sampleCount, metadata.duration);
  const frames = [];
  let totalFrameBytes = 0;
  for (const { index: ordinal, requestedTimestampMs } of ordinals) {
    const sampleIndex = frames.length;
    const decoded = await runProcess(ffmpegPath, [
      "-v", "error", "-i", inputPath, "-map", "0:v:0",
      "-vf", `select=eq(n\\,${ordinal}),scale='min(1024,iw)':'min(1024,ih)':force_original_aspect_ratio=decrease`,
      "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "pipe:1"
    ], { timeoutMs: LIMITS.timeoutMs, maxStdoutBytes: LIMITS.maxFrameBytes, maxStderrBytes: 16_384, runner });
    const bytes = decoded.stdout;
    const dimensions = pngDimensions(bytes);
    totalFrameBytes += bytes.length;
    if (!bytes.length || bytes.length > LIMITS.maxFrameBytes ||
        totalFrameBytes > LIMITS.maxTotalFrameBytes || dimensions.width < 1 || dimensions.height < 1 ||
        Math.max(dimensions.width, dimensions.height) > LIMITS.maxLongEdge) {
      throw new Error("VIDEO_FRAME_DIMENSIONS_REJECTED");
    }
    frames.push({
      index: sampleIndex,
      sourceFrameOrdinal: ordinal,
      requestedTimestampMs,
      timestampMs: Math.round(timestamps[ordinal] * 1000),
      sha256: createHash("sha256").update(bytes).digest("hex"),
      mimeType: "image/png",
      ...dimensions,
      bytes
    });
  }
  const manifestFrames = frames.map(({ index, requestedTimestampMs, timestampMs, sha256 }) => ({ index, requestedTimestampMs, timestampMs, sha256 }));
  let previous = -1;
  for (const frame of manifestFrames) {
    if (!SHA256.test(frame.sha256) || frame.timestampMs <= previous) {
      throw new Error("VIDEO_EXTRACTED_MANIFEST_INVALID");
    }
    previous = frame.timestampMs;
  }
  const decoder = { name: "ffmpeg", version: toolchainVersion, ffmpegPath, ffprobePath };
  const extractionManifest = {
    version: 1,
    inputVideoSha256: videoSha256,
    streamIndex: metadata.stream.index,
    decoder,
    durationSeconds: metadata.duration,
    frames: frames.map(({ index, sourceFrameOrdinal, requestedTimestampMs, timestampMs, sha256, mimeType, width, height, bytes }) => ({
      index, sourceFrameOrdinal, requestedTimestampMs, timestampMs, sha256, mimeType, width, height, byteLength: bytes.length
    }))
  };
  const extractionManifestSha256 = createHash("sha256")
    .update(JSON.stringify(extractionManifest))
    .digest("hex");
  return {
    videoSha256,
    decoder,
    durationSeconds: metadata.duration,
    sampledFramesDigest: digestManifest(manifestFrames),
    extractionManifest,
    extractionManifestSha256,
    sampledFrames: frames
  };
}

function digestManifest(frames) {
  return createHash("sha256").update(JSON.stringify(frames.map(frame => [
    frame.index, frame.timestampMs, frame.sha256.toLowerCase()
  ]))).digest("hex");
}
