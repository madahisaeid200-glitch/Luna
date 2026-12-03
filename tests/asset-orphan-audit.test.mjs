import assert from "node:assert/strict";
import { test } from "node:test";
import { auditAssetObjectInventory, listAndAuditAssetObjectInventory } from "../diagnostics/asset-orphan-audit.mjs";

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


test("collects multiple R2 pages before classifying the complete inventory", async () => {
  const complete = key("episode-11", "asset-11");
  const byteOnly = key("episode-12", "asset-12");
  const calls = [];
  const bucket = {
    async list(options) {
      calls.push(options);
      if (!options.cursor) {
        return { objects: [{ key: complete }], truncated: true, cursor: "page-2" };
      }
      return {
        objects: [{ key: complete + ".manifest.json" }, { key: byteOnly }],
        truncated: false
      };
    }
  };
  const report = await listAndAuditAssetObjectInventory({ bucket, maxItems: 5 });
  assert.equal(report.valid, true);
  assert.deepEqual(report.completePairs, [complete]);
  assert.deepEqual(report.orphanedBytes, [byteOnly]);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].prefix, "episodes/");
  assert.equal(calls[1].cursor, "page-2");
});

test("fails closed on repeated cursors, incomplete pages, list errors and inventory limits", async () => {
  const repeated = { async list() {
    return { objects: [], truncated: true, cursor: "same" };
  }};
  assert.equal((await listAndAuditAssetObjectInventory({ bucket: repeated })).code,
    "ASSET_INVENTORY_CURSOR_INVALID");

  const malformed = { async list() { return { objects: [] }; }};
  assert.equal((await listAndAuditAssetObjectInventory({ bucket: malformed })).code,
    "ASSET_INVENTORY_PAGE_INVALID");

  const failed = { async list() { throw new Error("private R2 failure"); }};
  assert.equal((await listAndAuditAssetObjectInventory({ bucket: failed })).code,
    "ASSET_INVENTORY_LIST_FAILED");

  const tooMany = { async list() {
    return { objects: Array.from({ length: 3 }, (_, i) => ({ key: key("ep", "asset-" + i) })), truncated: false };
  }};
  assert.equal((await listAndAuditAssetObjectInventory({ bucket: tooMany, maxItems: 2 })).code,
    "ASSET_INVENTORY_LIMIT_EXCEEDED");
});
