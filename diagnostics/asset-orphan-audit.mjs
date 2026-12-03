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
