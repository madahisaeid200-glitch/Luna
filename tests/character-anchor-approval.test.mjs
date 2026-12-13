import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildCharacterAnchorApproval,
  verifyCharacterAnchorApproval,
  CHARACTER_ANCHOR_REVIEW_CHECKS
} from "../diagnostics/character-anchor-approval.mjs";

const manifest = {
  schemaVersion: 1,
  assetId: "asset-001",
  episodeId: "episode-001",
  kind: "image",
  mimeType: "image/png",
  sha256: "a".repeat(64),
  storageKey: "episodes/episode-001/assets/asset-001/" + "a".repeat(64)
};
const checks = Object.fromEntries(CHARACTER_ANCHOR_REVIEW_CHECKS.map(key => [key, true]));
const input = () => ({
  asset: { valid: true, manifest: { ...manifest } },
  character: "LUNA",
  decision: "APPROVE",
  reviewerId: "test-owner-1",
  approvalId: "approval-001",
  approvedAt: "2026-12-03T10:00:00.000Z",
  checks: { ...checks }
});

test("creates a frozen, digest-bound owner approval record for a verified character anchor", () => {
  const result = buildCharacterAnchorApproval(input());
  assert.equal(result.accepted, true);
  assert.equal(result.status, "APPROVED");
  assert.equal(result.character, "LUNA");
  assert.equal(result.sha256, manifest.sha256);
  assert.equal(result.storageKey, manifest.storageKey);
  assert.equal(result.reviewerRole, "OWNER");
  assert.equal(result.reviewerId, "test-owner-1");
  assert.equal(result.provenance, "OWNER_APPROVED_VERIFIED_ASSET");
  assert.equal(result.identityVerified, false);
  assert.equal(result.biometricRecognitionPerformed, false);
  assert.equal(result.generationAuthorized, false);
  assert.equal(result.generationStarted, false);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.checks));
});

test("supports a separate LEO anchor without mixing character labels", () => {
  const result = buildCharacterAnchorApproval({ ...input(), character: "LEO" });
  assert.equal(result.character, "LEO");
});

test("rejects unverified, altered or non-image assets", () => {
  for (const asset of [
    { valid: false, manifest },
    { valid: true, manifest: { ...manifest, sha256: "bad" } },
    { valid: true, manifest: { ...manifest, storageKey: "episodes/forged" } },
    { valid: true, manifest: { ...manifest, kind: "video" } },
    { valid: true, manifest: { ...manifest, mimeType: "image/svg+xml" } }
  ]) {
    assert.equal(buildCharacterAnchorApproval({ ...input(), asset }).code,
      "CHARACTER_ANCHOR_ASSET_NOT_VERIFIED");
  }
});

test("requires explicit approval, valid character and complete review checklist", () => {
  assert.equal(buildCharacterAnchorApproval({ ...input(), decision: "REJECT" }).code,
    "CHARACTER_ANCHOR_APPROVAL_NOT_GRANTED");
  assert.equal(buildCharacterAnchorApproval({ ...input(), character: "BOTH" }).code,
    "CHARACTER_ANCHOR_CHARACTER_INVALID");
  const incomplete = input();
  delete incomplete.checks.handsAndAnatomyReviewed;
  assert.equal(buildCharacterAnchorApproval(incomplete).code,
    "CHARACTER_ANCHOR_REVIEW_CHECKLIST_INCOMPLETE");
});

test("rejects malformed approval IDs and non-canonical timestamps", () => {
  assert.equal(buildCharacterAnchorApproval({ ...input(), approvalId: "../bad" }).code,
    "CHARACTER_ANCHOR_APPROVAL_METADATA_INVALID");
  assert.equal(buildCharacterAnchorApproval({ ...input(), approvedAt: "yesterday" }).code,
    "CHARACTER_ANCHOR_APPROVAL_METADATA_INVALID");
});


test("revalidates persisted anchor approval against the exact verified asset", () => {
  const approval = buildCharacterAnchorApproval(input());
  const verified = verifyCharacterAnchorApproval(approval, input().asset, "test-owner-1");
  assert.equal(verified.valid, true);
  assert.equal(verified.character, "LUNA");

  const changedAsset = {
    valid: true,
    manifest: { ...manifest, sha256: "b".repeat(64),
      storageKey: "episodes/episode-001/assets/asset-001/" + "b".repeat(64) }
  };
  assert.equal(verifyCharacterAnchorApproval(approval, changedAsset, "test-owner-1").code,
    "CHARACTER_ANCHOR_ASSET_BINDING_MISMATCH");

  for (const invalidManifest of [
    { ...manifest, schemaVersion: 2 },
    { ...manifest, assetId: "../forged" },
    { ...manifest, episodeId: "bad/episode" },
    { ...manifest, sha256: "not-a-digest" },
    { ...manifest, mimeType: "image/svg+xml" },
    { ...manifest, storageKey: "episodes/forged" }
  ]) {
    assert.equal(
      verifyCharacterAnchorApproval(approval, { valid: true, manifest: invalidManifest }).code,
      "CHARACTER_ANCHOR_ASSET_BINDING_MISMATCH"
    );
  }
});

test("rejects altered approval records and unsafe authorization flags", () => {
  const approval = buildCharacterAnchorApproval(input());
  for (const patch of [
    { generationAuthorized: true },
    { identityVerified: true },
    { humanReviewRequired: false },
    { decision: "REJECT" },
    { reviewerRole: "CLIENT" },
    { reviewerId: "" },
    { checks: { ...checks, faceAppearanceReviewed: false } }
  ]) {
    assert.equal(verifyCharacterAnchorApproval({ ...approval, ...patch }, input().asset, "test-owner-1").code,
      "CHARACTER_ANCHOR_APPROVAL_RECORD_INVALID");
  }
});

test("requires the current server owner identity when verifying persisted approvals", () => {
  const approval = buildCharacterAnchorApproval(input());
  assert.equal(verifyCharacterAnchorApproval(approval, input().asset).code,
    "CHARACTER_ANCHOR_OWNER_POLICY_INVALID");
  assert.equal(verifyCharacterAnchorApproval(approval, input().asset, "another-owner").code,
    "CHARACTER_ANCHOR_REVIEWER_MISMATCH");
});

test("requires a server-supplied reviewer identity when building an owner approval", () => {
  assert.equal(buildCharacterAnchorApproval({ ...input(), reviewerId: "" }).code,
    "CHARACTER_ANCHOR_REVIEWER_INVALID");
  assert.equal(buildCharacterAnchorApproval({ ...input(), reviewerId: "x".repeat(257) }).code,
    "CHARACTER_ANCHOR_REVIEWER_INVALID");
});
