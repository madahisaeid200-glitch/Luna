import assert from "node:assert/strict";
import { test } from "node:test";
import { validateSceneAssetOwnershipV1 } from "../diagnostics/scene-asset-ownership-v1.mjs";

const ownerId = "11111111-1111-4111-8111-111111111111";
const episodeId = "22222222-2222-4222-8222-222222222222";
const sceneId = "33333333-3333-4333-8333-333333333333";
const sceneAssetId = "44444444-4444-4444-8444-444444444444";
const lunaAnchorAssetId = "55555555-5555-4555-8555-555555555555";
const leoAnchorAssetId = "66666666-6666-4666-8666-666666666666";

function fixture() {
  const request = { episodeId, sceneId, sceneAssetId, lunaAnchorAssetId, leoAnchorAssetId };
  const registry = [
    { assetId: sceneAssetId, ownerId, storageClass: "PRIVATE_PREVIEW", role: "SCENE", episodeId, sceneId, objectKey: "server/scene/scene.png" },
    { assetId: lunaAnchorAssetId, ownerId, storageClass: "PRIVATE_PREVIEW", role: "LUNA_ANCHOR", ownerApproved: true, objectKey: "server/anchors/luna.png" },
    { assetId: leoAnchorAssetId, ownerId, storageClass: "PRIVATE_PREVIEW", role: "LEO_ANCHOR", ownerApproved: true, objectKey: "server/anchors/leo.png" }
  ];
  return { request, registry };
}

test("resolves opaque IDs to server-owned private object keys", () => {
  const { request, registry } = fixture();
  const result = validateSceneAssetOwnershipV1(request, registry, { ownerId });
  assert.equal(result.accepted, true);
  assert.equal(result.ownershipVerified, true);
  assert.equal(result.resolvedAssets.scene.objectKey, "server/scene/scene.png");
  assert.equal(result.resolvedAssets.LUNA.objectKey, "server/anchors/luna.png");
  assert.equal(result.resolvedAssets.LEO.objectKey, "server/anchors/leo.png");
});

test("rejects client-supplied object keys and extra evidence fields", () => {
  const { request, registry } = fixture();
  request.objectKey = "attacker/selected.png";
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_REQUEST_SHAPE_INVALID");
});

test("rejects malformed or non-v4 identifiers", () => {
  const { request, registry } = fixture();
  request.sceneId = "scene-001";
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_IDENTIFIER_INVALID");
});

test("rejects cross-owner registry records", () => {
  const { request, registry } = fixture();
  registry[1].ownerId = "77777777-7777-4777-8777-777777777777";
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_OWNER_OR_STORAGE_MISMATCH");
});

test("rejects cross-episode and cross-scene substitution", () => {
  const { request, registry } = fixture();
  registry[0].episodeId = "88888888-8888-4888-8888-888888888888";
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_EPISODE_OR_SCENE_MISMATCH");
});

test("rejects unknown assets and unavailable registries", () => {
  const { request, registry } = fixture();
  assert.equal(validateSceneAssetOwnershipV1(request, [], { ownerId }).code, "SCENE_ASSET_REGISTRY_RECORD_MISSING");
  assert.equal(validateSceneAssetOwnershipV1(request, null, { ownerId }).code, "SCENE_ASSET_REGISTRY_UNAVAILABLE");
});

test("rejects unapproved or incorrectly typed character anchors", () => {
  const { request, registry } = fixture();
  registry[1].ownerApproved = false;
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_ANCHOR_NOT_APPROVED");
});

test("rejects reused asset IDs for scene and character anchors", () => {
  const { request, registry } = fixture();
  request.leoAnchorAssetId = request.lunaAnchorAssetId;
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_IDS_NOT_DISTINCT");
});

test("rejects duplicate asset IDs in the trusted registry as ambiguous", () => {
  const { request, registry } = fixture();
  registry.push({ ...registry[0], objectKey: "server/scene/duplicate.png" });
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_REGISTRY_DUPLICATE_ID");
});

test("rejects different asset IDs that alias the same private object key", () => {
  const { request, registry } = fixture();
  registry[2].objectKey = registry[1].objectKey;
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_OBJECT_KEYS_NOT_DISTINCT");
});

test("rejects an invalid authenticated owner context", () => {
  const { request, registry } = fixture();
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId: "owner-1" }).code, "SCENE_ASSET_IDENTIFIER_INVALID");
});

test("rejects assets outside the private Preview storage class", () => {
  const { request, registry } = fixture();
  registry[0].storageClass = "PUBLIC";
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_OWNER_OR_STORAGE_MISMATCH");
});

test("rejects scene IDs that do not match the registered scene", () => {
  const { request, registry } = fixture();
  registry[0].sceneId = "99999999-9999-4999-8999-999999999999";
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_EPISODE_OR_SCENE_MISMATCH");
});

test("rejects anchor records with swapped character roles", () => {
  const { request, registry } = fixture();
  registry[1].role = "LEO_ANCHOR";
  assert.equal(validateSceneAssetOwnershipV1(request, registry, { ownerId }).code, "SCENE_ASSET_ANCHOR_NOT_APPROVED");
});
