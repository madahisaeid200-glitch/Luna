# LUNA/LEO offline video frame extraction contract

**Status:** an offline FFmpeg extractor module now exists, but it has not yet passed a real decoder smoke test. No vision provider or media upload is implemented.

## Goal

Replace synthetic sampled-frame fixtures with a deterministic, offline extraction stage before any temporal or face-geometry assessment is treated as evidence. Extraction must operate on a user-supplied local video and must never call an AI provider or unlock generation.

## Required implementation boundary

- Use an explicitly installed FFmpeg/ffprobe toolchain; record the exact runtime version in every extraction manifest. Do not silently download binaries at runtime. CI currently installs the Ubuntu runner's distribution package; pinning an exact package/build is a separate reproducibility requirement before release.
- Invoke processes with argument arrays (never a shell command string); impose a wall-clock timeout and bounded stdout/stderr.
- Accept only a regular local file. Reject symlinks, missing files, unsupported containers/codecs, and files over a conservative byte cap.
- Probe metadata before decoding. Require exactly one selected video stream, finite positive duration, and a hard duration cap.
- Bound sampled frames (initial pilot: 2–24), decoded dimensions (maximum long edge 1024 px), per-frame bytes, and total decoded bytes.
- Sample deterministic, strictly increasing timestamps inside the video duration. Record the decoder-reported presentation timestamp for each extracted frame; do not substitute the requested seek time if the decoder reports a different timestamp.
- Hash the exact encoded frame bytes with SHA-256. The manifest must bind the input video digest, decoder/tool version, stream index, frame ordinal, actual presentation timestamp, dimensions, MIME type, and frame digest.
- Fail closed on missing frames, duplicate/non-increasing timestamps, duplicate frame ordinals, invalid dimensions, malformed output, or any mismatch between the extracted bytes and their recorded digest.
- Keep extracted bytes local and ephemeral. Do not persist private frames to public artifacts, logs, Git, or external services.

## Evidence boundary

The extractor implementation remains release-unverified until the real decoder smoke test below passes in CI. A passing smoke test can establish only that local frame bytes were decoded from a particular input using the recorded toolchain and that their digests match. It does **not** prove:
- that LUNA or LEO is the person depicted;
- that a face/landmark detector is accurate;
- that motion is natural or identity is stable;
- that a provider's quality scores are truthful;
- that a human has approved the result.

The existing temporal and geometry validators consume provider-reported structured evidence. They must not be described as actual visual assessment until a separately reviewed vision adapter processes these exact extracted frame bytes under explicit consent, transfer, and licensing gates.

## Test strategy

1. Unit-test timestamp planning, limits, manifest validation, digest mismatch, malformed probe metadata, and failure handling with deterministic fixtures.
2. Generate a tiny synthetic test-pattern MP4 inside the CI runner; do not commit a video fixture and never use private LUNA/LEO reference images.
3. Run a real FFmpeg smoke test in CI; assert frame count, monotonic decoder timestamps, dimensions, MIME type, input/frame SHA-256 recomputation, and manifest validation.
4. Keep mock-only tests clearly labelled as contract tests. A mocked process runner is not evidence that FFmpeg successfully decoded media.
5. Keep all existing generation locks and provider-transfer gates unchanged.

## Release gate

Do not claim real video QA until the extractor has passed a real decoder smoke test and the downstream assessment has been bound to the exact extracted frame manifest. Do not enable generation based on extraction or model-reported QA alone; human review and separately approved identity verification remain required.
