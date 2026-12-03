import assert from "node:assert/strict";
import { test } from "node:test";
import { auditAssetObjectInventory } from "../diagnostics/asset-orphan-audit.mjs";

const key = (episode, asset, digest = "a".repeat(64)) =>
  `episodes/${episode}/assets/${asset}/${digest}`;

test("classifies complete pairs and both orphan directions without deleting", () => {
  const complete = key("episode-01", "asset-01");
  const byteOnly = key("episode-02", "asset-02");
  const manifestOnly = key("episode-03", "asset-03");
  const report = auditAssetObjectInventory([
    complete, complete + ".manifest.json",
    byteOnly,
    manifestOnly + ".manifest.json"
  ]);

  assert.equal(report.valid, true);
  assert.equal(report.readOnly, true);
  assert.equal(report.deletionPerformed, false);
  assert.deepEqual(report.completePairs, [complete]);
  assert.deepEqual(report.orphanedBytes, [byteOnly]);
  assert.deepEqual(report.orphanedManifests, [manifestOnly]);
});

test("isolates malformed and unrelated object keys", () => {
  const report = auditAssetObjectInventory([
    "../escape",
    "episodes/episode-01/assets/asset-01/not-a-digest",
    "misc/unrelated-object"
  ]);
  assert.equal(report.valid, true);
  assert.equal(report.unrecognizedKeys.length, 3);
  assert.equal(report.orphanedBytes.length, 0);
  assert.equal(report.orphanedManifests.length, 0);
});

test("rejects duplicate, malformed and oversized inventory inputs", () => {
  const valid = key("episode-01", "asset-01");
  assert.equal(auditAssetObjectInventory([valid, valid]).code, "ASSET_INVENTORY_ENTRY_INVALID");
  assert.equal(auditAssetObjectInventory([null]).code, "ASSET_INVENTORY_ENTRY_INVALID");
  assert.equal(auditAssetObjectInventory(new Array(10_001).fill("x")).code, "ASSET_INVENTORY_INVALID");
});

console.log("PASS: R2 inventory audit is read-only and reports complete pairs, orphans and unknown keys.");
