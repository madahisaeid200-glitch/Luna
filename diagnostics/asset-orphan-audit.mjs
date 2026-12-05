const ASSET_KEY = /^episodes\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}\/assets\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}\/[a-f0-9]{64}$/;
const MANIFEST_SUFFIX = ".manifest.json";
const MAX_INVENTORY_ITEMS = 10_000;

/**
 * Classifies an R2 inventory without reading, mutating, or deleting objects.
 * A storage object without its sidecar (or vice versa) is reported for
 * operator review only. This helper is deliberately not wired to the Worker.
 */
export function auditAssetObjectInventory(keys) {
  if (!Array.isArray(keys) || keys.length > MAX_INVENTORY_ITEMS) {
    return { valid: false, code: "ASSET_INVENTORY_INVALID" };
  }

  const unique = new Set();
  for (const key of keys) {
    if (typeof key !== "string" || !key || key.length > 512 || unique.has(key)) {
      return { valid: false, code: "ASSET_INVENTORY_ENTRY_INVALID" };
    }
    unique.add(key);
  }

  const bytes = new Set();
  const manifests = new Set();
  const unrecognizedKeys = [];

  for (const key of unique) {
    if (key.endsWith(MANIFEST_SUFFIX)) {
      const storageKey = key.slice(0, -MANIFEST_SUFFIX.length);
      if (ASSET_KEY.test(storageKey)) manifests.add(storageKey);
      else unrecognizedKeys.push(key);
    } else if (ASSET_KEY.test(key)) {
      bytes.add(key);
    } else {
      unrecognizedKeys.push(key);
    }
  }

  const completePairs = [];
  const orphanedBytes = [];
  const orphanedManifests = [];
  for (const key of bytes) {
    if (manifests.has(key)) completePairs.push(key);
    else orphanedBytes.push(key);
  }
  for (const key of manifests) {
    if (!bytes.has(key)) orphanedManifests.push(key);
  }

  const sort = values => values.sort();
  return Object.freeze({
    valid: true,
    readOnly: true,
    deletionPerformed: false,
    inventoryCount: unique.size,
    completePairs: Object.freeze(sort(completePairs)),
    orphanedBytes: Object.freeze(sort(orphanedBytes)),
    orphanedManifests: Object.freeze(sort(orphanedManifests)),
    unrecognizedKeys: Object.freeze(sort(unrecognizedKeys))
  });
}


/**
 * Collects a bounded, paginated R2 inventory and classifies it.
 * The function is read-only and intentionally is not wired to the Worker.
 * No partial report is returned when pagination is incomplete or malformed.
 */
export async function listAndAuditAssetObjectInventory({ bucket, maxItems = MAX_INVENTORY_ITEMS } = {}) {
  if (!bucket || typeof bucket.list !== "function" ||
      !Number.isSafeInteger(maxItems) || maxItems < 1 ||
      maxItems > MAX_INVENTORY_ITEMS) {
    return { valid: false, code: "ASSET_INVENTORY_SOURCE_INVALID" };
  }

  const keys = [];
  const cursors = new Set();
  let cursor;

  try {
    for (;;) {
      const remaining = maxItems - keys.length;
      const page = await bucket.list({
        prefix: "episodes/",
        limit: Math.min(1000, remaining + 1),
        ...(cursor ? { cursor } : {})
      });
      if (!page || !Array.isArray(page.objects) || typeof page.truncated !== "boolean") {
        return { valid: false, code: "ASSET_INVENTORY_PAGE_INVALID" };
      }

      for (const object of page.objects) {
        if (!object || typeof object.key !== "string") {
          return { valid: false, code: "ASSET_INVENTORY_ENTRY_INVALID" };
        }
        keys.push(object.key);
        if (keys.length > maxItems) {
          return { valid: false, code: "ASSET_INVENTORY_LIMIT_EXCEEDED" };
        }
      }

      if (!page.truncated) break;
      if (typeof page.cursor !== "string" || !page.cursor || cursors.has(page.cursor)) {
        return { valid: false, code: "ASSET_INVENTORY_CURSOR_INVALID" };
      }
      cursors.add(page.cursor);
      cursor = page.cursor;
    }
  } catch {
    return { valid: false, code: "ASSET_INVENTORY_LIST_FAILED" };
  }

  return auditAssetObjectInventory(keys);
}
