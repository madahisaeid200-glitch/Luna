import assert from "node:assert/strict";
import { test } from "node:test";
import { validateCharacterAppearanceContinuity } from "../diagnostics/character-appearance-continuity-contract.mjs";

const hash = n => String(n).padStart(64, "0");
const references = {
  LUNA: { assetId: "luna-anchor-v1", sha256: hash(1) },
  LEO: { assetId: "leo-anchor-v1", sha256: hash(2) }
};
const scenes = [
  { sceneId: "scene-01", sceneSha256: hash(11) },
  { sceneId: "scene-02", sceneSha256: hash(12) },
  { sceneId: "scene-03", sceneSha256: hash(13) }
];
const observation = (character, score = 0.96) => ({
  referenceAssetId: references[character].assetId,
  referenceSha256: references[character].sha256,
  visible: true,
  assessable: true,
  similarityScore: score
});
const evidence = () => ({
  episodeId: "episode-01",
  providerId: "offline-fixture-provider",
  model: "offline-appearance-model-v1",
  assessmentId: "appearance-assessment-01",
  normalizationVersion: "appearance-reference-v1",
  scenes: scenes.map(scene => ({
    ...scene, LUNA: observation("LUNA"), LEO: observation("LEO")
  }))
});
const validate = (patch = {}, inputPatch = {}) => validateCharacterAppearanceContinuity({
  episodeId: "episode-01", referenceAssets: references, scenes, evidence: evidence(),
  policy: { enabled: true, consentConfirmed: true, externalTransferApproved: true,
    providerLicenseApproved: true, allowedProviderIds: ["offline-fixture-provider"],
    allowedModelIds: ["offline-appearance-model-v1"] },
  ...inputPatch, ...patch
});

test("accepts independent LUNA and LEO anchor matches across ordered scenes", () => {
  const result = validate();
  assert.equal(result.accepted, true);
  assert.equal(result.sceneCount, 3);
  assert.equal(result.scores.length, 6);
  assert.equal(result.identityVerified, false);
  assert.equal(result.humanReviewRequired, true);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
});


test("rejects a shared reference asset or digest for LUNA and LEO", () => {
  const sharedAssetId = {
    ...references,
    LEO: { assetId: references.LUNA.assetId, sha256: hash(2) }
  };
  assert.equal(validate({}, { referenceAssets: sharedAssetId }).code,
    "CHARACTER_REFERENCE_ASSETS_NOT_DISTINCT");

  const sharedDigest = {
    ...references,
    LEO: { assetId: "leo-anchor-v2", sha256: references.LUNA.sha256 }
  };
  assert.equal(validate({}, { referenceAssets: sharedDigest }).code,
    "CHARACTER_REFERENCE_ASSETS_NOT_DISTINCT");
});

test("rejects a scene whose visual similarity falls below the configured threshold", () => {
  const bad = evidence();
  bad.scenes[1].LEO = observation("LEO", 0.84);
  const result = validate({ evidence: bad });
  assert.equal(result.code, "CHARACTER_APPEARANCE_SIMILARITY_BELOW_THRESHOLD");
  assert.equal(result.character, "LEO");
  assert.equal(result.scenePosition, 1);
});

test("rejects swapped character anchors instead of allowing LUNA and LEO to cross-match", () => {
  const bad = evidence();
  bad.scenes[0].LUNA = {
    ...observation("LEO"), referenceAssetId: references.LEO.assetId,
    referenceSha256: references.LEO.sha256
  };
  assert.equal(validate({ evidence: bad }).code, "CHARACTER_APPEARANCE_REFERENCE_MISMATCH");
});

test("rejects scene order, digest, and reference digest mismatches", () => {
  const wrongOrder = evidence();
  wrongOrder.scenes.reverse();
  assert.equal(validate({ evidence: wrongOrder }).code, "CHARACTER_APPEARANCE_SCENE_EVIDENCE_MISMATCH");

  const wrongSceneDigest = evidence();
  wrongSceneDigest.scenes[1].sceneSha256 = hash(99);
  assert.equal(validate({ evidence: wrongSceneDigest }).code, "CHARACTER_APPEARANCE_SCENE_EVIDENCE_MISMATCH");

  const wrongReference = evidence();
  wrongReference.scenes[2].LEO.referenceSha256 = hash(88);
  assert.equal(validate({ evidence: wrongReference }).code, "CHARACTER_APPEARANCE_REFERENCE_MISMATCH");
});

test("rejects invisible, unassessable, malformed and out-of-range similarity evidence", () => {
  for (const patch of [
    { visible: false },
    { assessable: false },
    { similarityScore: NaN },
    { similarityScore: 1.01 }
  ]) {
    const bad = evidence();
    bad.scenes[0].LUNA = { ...observation("LUNA"), ...patch };
    assert.equal(validate({ evidence: bad }).code, "CHARACTER_APPEARANCE_OBSERVATION_INVALID");
  }
});

test("rejects missing evidence, malformed manifests and uncalibrated unsafe policy values", () => {
  assert.equal(validate({ evidence: null }).code, "CHARACTER_APPEARANCE_EVIDENCE_INVALID");
  assert.equal(validate({ minSimilarity: 0.7 }).code, "CHARACTER_APPEARANCE_INPUT_INVALID");
  assert.equal(validate({}, { scenes: [...scenes, scenes[0]] }).code,
    "CHARACTER_APPEARANCE_SCENE_MANIFEST_INVALID");
  assert.equal(validate({}, { referenceAssets: { ...references, LEO: { assetId: "leo", sha256: "bad" } } }).code,
    "CHARACTER_REFERENCE_ASSET_INVALID");
});

console.log("PASS: LUNA and LEO appearance evidence is independently bound to immutable anchor assets and scene digests.");
console.log("PASS: cross-character anchor swaps, low similarity, missing observations and replayable mismatches fail closed.");


test("requires explicit consent, transfer and license approvals before accepting provider evidence", () => {
  const base = {
    enabled: true, consentConfirmed: true, externalTransferApproved: true,
    providerLicenseApproved: true, allowedProviderIds: ["offline-fixture-provider"],
    allowedModelIds: ["offline-appearance-model-v1"]
  };
  assert.equal(validate({}, { policy: { ...base, enabled: false } }).code,
    "CHARACTER_APPEARANCE_QA_DISABLED");
  assert.equal(validate({}, { policy: { ...base, consentConfirmed: false } }).code,
    "CHARACTER_APPEARANCE_CONSENT_REQUIRED");
  assert.equal(validate({}, { policy: { ...base, externalTransferApproved: false } }).code,
    "CHARACTER_APPEARANCE_EXTERNAL_TRANSFER_NOT_APPROVED");
  assert.equal(validate({}, { policy: { ...base, providerLicenseApproved: false } }).code,
    "CHARACTER_APPEARANCE_PROVIDER_LICENSE_NOT_APPROVED");
});

test("rejects provider or model evidence outside the explicit allowlists", () => {
  const unapprovedProvider = evidence();
  unapprovedProvider.providerId = "unknown-provider";
  assert.equal(validate({ evidence: unapprovedProvider }).code,
    "CHARACTER_APPEARANCE_EVIDENCE_INVALID");

  const unapprovedModel = evidence();
  unapprovedModel.model = "unknown-model";
  assert.equal(validate({ evidence: unapprovedModel }).code,
    "CHARACTER_APPEARANCE_EVIDENCE_INVALID");

  assert.equal(validate({}, { policy: { enabled: true, consentConfirmed: true,
    externalTransferApproved: true, providerLicenseApproved: true,
    allowedProviderIds: [], allowedModelIds: ["offline-appearance-model-v1"] } }).code,
    "CHARACTER_APPEARANCE_PROVIDER_ALLOWLIST_INVALID");
});
