/**
 * Explicitly gated adapter boundary for scene-level visual QA.
 *
 * This module does not implement a provider, perform face recognition, or
 * authorize generation. The injected provider is the only component that may
 * transmit image bytes. All transfer and licensing approvals are mandatory.
 */
export async function assessSceneVisualQuality(input, options = {}) {
  const fail = (code, providerCalled = false, details = {}) => ({
    accepted: false,
    code,
    providerCalled,
    generationAuthorized: false,
    generationStarted: false,
    ...details
  });

  const policy = options.policy;
  const provider = options.provider;
  const providerId = options.providerId;
  const minScore = options.minScore ?? 8;
  const timeoutMs = options.timeoutMs ?? 15000;

  if (!policy || policy.enabled !== true) return fail("VISION_QA_DISABLED");
  if (policy.consentConfirmed !== true) return fail("IMAGE_CONSENT_REQUIRED");
  if (policy.externalTransferApproved !== true) return fail("EXTERNAL_IMAGE_TRANSFER_NOT_APPROVED");
  if (policy.providerLicenseApproved !== true) return fail("PROVIDER_LICENSE_NOT_APPROVED");
  if (typeof providerId !== "string" || !providerId.trim() ||
      !Array.isArray(policy.allowedProviderIds) ||
      !policy.allowedProviderIds.includes(providerId)) {
    return fail("VISION_PROVIDER_NOT_ALLOWLISTED");
  }
  if (!Array.isArray(policy.allowedModelIds) ||
      policy.allowedModelIds.length === 0 ||
      policy.allowedModelIds.some(id => typeof id !== "string" || !id.trim())) {
    return fail("VISION_MODEL_ALLOWLIST_INVALID");
  }
  if (!provider || typeof provider.analyzeImage !== "function") {
    return fail("VISION_PROVIDER_ADAPTER_UNAVAILABLE");
  }
  if (!Number.isFinite(minScore) || minScore < 8 || minScore > 10 ||
      !Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) {
    return fail("VISION_QA_POLICY_INVALID");
  }
  if (!input || !(input.imageBytes instanceof Uint8Array) || input.imageBytes.byteLength === 0) {
    return fail("IMAGE_BYTES_INVALID");
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(input.mimeType)) {
    return fail("IMAGE_MIME_TYPE_UNSUPPORTED");
  }

  // Validate the actual file signature; MIME headers alone are not trustworthy.
  const imageBytes = input.imageBytes;
  const isPng = imageBytes.byteLength >= 8 &&
    imageBytes[0] === 0x89 && imageBytes[1] === 0x50 &&
    imageBytes[2] === 0x4e && imageBytes[3] === 0x47 &&
    imageBytes[4] === 0x0d && imageBytes[5] === 0x0a &&
    imageBytes[6] === 0x1a && imageBytes[7] === 0x0a;
  const isJpeg = imageBytes.byteLength >= 3 &&
    imageBytes[0] === 0xff && imageBytes[1] === 0xd8 && imageBytes[2] === 0xff;
  const webpRiffSize = imageBytes.byteLength >= 8
    ? imageBytes[4] + (imageBytes[5] << 8) + (imageBytes[6] << 16) + (imageBytes[7] << 24)
    : -1;
  const isWebp = imageBytes.byteLength >= 12 &&
    imageBytes[0] === 0x52 && imageBytes[1] === 0x49 &&
    imageBytes[2] === 0x46 && imageBytes[3] === 0x46 &&
    webpRiffSize === imageBytes.byteLength - 8 &&
    imageBytes[8] === 0x57 && imageBytes[9] === 0x45 &&
    imageBytes[10] === 0x42 && imageBytes[11] === 0x50;
  const signatureMatches =
    (input.mimeType === "image/png" && isPng) ||
    (input.mimeType === "image/jpeg" && isJpeg) ||
    (input.mimeType === "image/webp" && isWebp);
  if (!signatureMatches) return fail("IMAGE_SIGNATURE_MISMATCH");
  const maxBytes = policy.maxImageBytes;
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 5 * 1024 * 1024 ||
      input.imageBytes.byteLength > maxBytes) {
    return fail("IMAGE_SIZE_LIMIT_EXCEEDED");
  }

  // Use the Web Crypto API so this adapter runs in both Node test fixtures
  // and the Cloudflare Workers runtime without a Node.js compatibility shim.
  if (!globalThis.crypto?.subtle?.digest) return fail("WEB_CRYPTO_UNAVAILABLE");
  let sceneSha256;
  try {
    const digestBuffer = await globalThis.crypto.subtle.digest("SHA-256", imageBytes);
    sceneSha256 = Array.from(new Uint8Array(digestBuffer), byte =>
      byte.toString(16).padStart(2, "0")
    ).join("");
  } catch {
    return fail("IMAGE_DIGEST_COMPUTATION_FAILED");
  }
  if (input.expectedSha256 !== undefined &&
      (typeof input.expectedSha256 !== "string" ||
       input.expectedSha256.toLowerCase() !== sceneSha256)) {
    return fail("IMAGE_DIGEST_MISMATCH");
  }

  const controller = new AbortController();
  let timer;
  let providerResult;
  try {
    providerResult = await Promise.race([
      Promise.resolve().then(() => provider.analyzeImage({
        imageBytes: Uint8Array.from(input.imageBytes),
        mimeType: input.mimeType,
        sceneSha256,
        purpose: "SCENE_VISUAL_QUALITY_ONLY",
        promptVersion: "luna-scene-qa-v1",
        signal: controller.signal
      })),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("VISION_QA_TIMEOUT"));
        }, timeoutMs);
      })
    ]);
  } catch (error) {
    return fail(error?.message === "VISION_QA_TIMEOUT"
      ? "VISION_PROVIDER_TIMEOUT" : "VISION_PROVIDER_ERROR", true);
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (!providerResult || typeof providerResult !== "object" ||
      providerResult.sceneSha256 !== sceneSha256 ||
      typeof providerResult.assessmentId !== "string" || !providerResult.assessmentId.trim() ||
      typeof providerResult.model !== "string" || !providerResult.model.trim() ||
      providerResult.decision !== "PASS" ||
      !providerResult.checks || typeof providerResult.checks !== "object" ||
      Array.isArray(providerResult.checks)) {
    return fail("VISION_PROVIDER_EVIDENCE_INVALID", true);
  }
  if (!policy.allowedModelIds.includes(providerResult.model)) {
    return fail("VISION_PROVIDER_MODEL_NOT_ALLOWLISTED", true, {
      providerId,
      model: providerResult.model
    });
  }

  const scoreKeys = [
    "photorealism",
    "anatomy",
    "hands",
    "lighting",
    "faceNeckContinuity",
    "bodyProportions"
  ];
  for (const key of scoreKeys) {
    const score = providerResult.checks[key];
    if (!Number.isFinite(score) || score < 0 || score > 10) {
      return fail("VISION_QA_SCORE_INVALID", true, { check: key });
    }
    if (score < minScore) {
      return fail("VISION_QA_SCORE_BELOW_THRESHOLD", true, { check: key, score });
    }
  }
  if (providerResult.checks.extraFaces !== false ||
      providerResult.checks.reflectionArtifacts !== false ||
      !Array.isArray(providerResult.checks.visibleDefects) ||
      providerResult.checks.visibleDefects.length !== 0) {
    return fail("VISION_QA_DEFECTS_DETECTED", true);
  }

  return {
    accepted: true,
    code: "SCENE_VISUAL_QA_ACCEPTED",
    providerCalled: true,
    providerId,
    assessmentId: providerResult.assessmentId,
    model: providerResult.model,
    sceneSha256,
    checks: Object.fromEntries([
      ...scoreKeys.map(key => [key, providerResult.checks[key]]),
      ["extraFaces", false],
      ["reflectionArtifacts", false],
      ["visibleDefects", []]
    ]),
    interpretation: "Provider-reported scene quality evidence only; not face identity verification or human approval.",
    identityVerified: false,
    generationAuthorized: false,
    generationStarted: false
  };
}
