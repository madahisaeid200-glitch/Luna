/**
 * LUNA private scene-asset ownership contract v1.
 *
 * Pure validation only. The registry argument must be loaded by trusted
 * server code; this module does not create IDs, read storage, or authenticate
 * a caller. Object keys are returned only from matched server registry rows.
 */
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REQUEST_KEYS = [
  "episodeId", "sceneId", "sceneAssetId", "lunaAnchorAssetId", "leoAnchorAssetId"
];

const reject = (code) => ({
  accepted: false,
  status: "REVIEW",
  code,
  resolvedAssets: null,
  ownershipVerified: false
});

function isUuidV4(value) {
  return typeof value === "string" && UUID_V4.test(value);
}

/**
 * Resolve five opaque client IDs against trusted, server-loaded registry rows.
 * ownerId must come from authenticated server context, never request JSON.
 * Registry rows and their objectKey fields must originate from private storage
 * registration, never from client-submitted evidence.
 */
export function validateSceneAssetOwnershipV1(request, registry, { ownerId } = {}) {
  if (!request || typeof request !== "object" || Array.isArray(request) ||
      Object.keys(request).length !== REQUEST_KEYS.length ||
      Object.keys(request).some((key) => !REQUEST_KEYS.includes(key))) {
    return reject("SCENE_ASSET_REQUEST_SHAPE_INVALID");
  }
  if (!isUuidV4(ownerId) || REQUEST_KEYS.some((key) => !isUuidV4(request[key]))) {
    return reject("SCENE_ASSET_IDENTIFIER_INVALID");
  }
  if (!Array.isArray(registry)) return reject("SCENE_ASSET_REGISTRY_UNAVAILABLE");

  const requestedIds = [
    request.sceneAssetId, request.lunaAnchorAssetId, request.leoAnchorAssetId
  ];
  if (new Set(requestedIds).size !== requestedIds.length) {
    return reject("SCENE_ASSET_IDS_NOT_DISTINCT");
  }

  const byId = new Map();
  for (const row of registry) {
    if (!row || typeof row !== "object" || !isUuidV4(row.assetId)) continue;
    // Duplicate IDs make the registry ambiguous; never silently choose one row.
    if (byId.has(row.assetId)) return reject("SCENE_ASSET_REGISTRY_DUPLICATE_ID");
    byId.set(row.assetId, row);
  }
  const scene = byId.get(request.sceneAssetId);
  const luna = byId.get(request.lunaAnchorAssetId);
  const leo = byId.get(request.leoAnchorAssetId);
  if (!scene || !luna || !leo) return reject("SCENE_ASSET_REGISTRY_RECORD_MISSING");

  const privateRow = (row) =>
    row.ownerId === ownerId &&
    row.storageClass === "PRIVATE_PREVIEW" &&
    typeof row.objectKey === "string" &&
    row.objectKey.length > 0 &&
    row.objectKey.length <= 512;

  if (![scene, luna, leo].every(privateRow)) {
    return reject("SCENE_ASSET_OWNER_OR_STORAGE_MISMATCH");
  }
  // Different IDs must not alias the same private object key.
  if (new Set([scene.objectKey, luna.objectKey, leo.objectKey]).size !== 3) {
    return reject("SCENE_ASSET_OBJECT_KEYS_NOT_DISTINCT");
  }
  if (scene.role !== "SCENE" ||
      scene.episodeId !== request.episodeId ||
      scene.sceneId !== request.sceneId) {
    return reject("SCENE_ASSET_EPISODE_OR_SCENE_MISMATCH");
  }
  if (luna.role !== "LUNA_ANCHOR" || luna.ownerApproved !== true ||
      leo.role !== "LEO_ANCHOR" || leo.ownerApproved !== true) {
    return reject("SCENE_ASSET_ANCHOR_NOT_APPROVED");
  }

  return {
    accepted: true,
    status: "RESOLVED",
    code: "SCENE_ASSET_OWNERSHIP_V1_RESOLVED",
    ownershipVerified: true,
    episodeId: request.episodeId,
    sceneId: request.sceneId,
    resolvedAssets: {
      scene: { assetId: scene.assetId, objectKey: scene.objectKey },
      LUNA: { assetId: luna.assetId, objectKey: luna.objectKey },
      LEO: { assetId: leo.assetId, objectKey: leo.objectKey }
    }
  };
}
