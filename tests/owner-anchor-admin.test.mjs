import test from "node:test";
import assert from "node:assert/strict";
import {
  REQUIRED_CHECKS,
  WORKER_ORIGIN,
  buildOwnerRequest,
  buildOwnerFetchOptions,
  parseOwnerAdminArgs,
  readOwnerAdminEnvironment
} from "../scripts/owner-anchor-admin.mjs";

const hash = "a".repeat(64);
const key = "episodes/episode-01/assets/asset-01/" + hash;

test("approve arguments bind the character, asset id and exact SHA-256 from storageKey", () => {
  const parsed = parseOwnerAdminArgs(["approve", "LUNA", key]);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.character, "LUNA");
  assert.equal(parsed.assetId, "asset-01");
  assert.equal(parsed.sha256, hash);
  const payload = buildOwnerRequest("approve", parsed);
  assert.equal(payload.mode, "character_anchor_approve");
  assert.equal(payload.storageKey, key);
  assert.deepEqual(Object.keys(payload.checks), [...REQUIRED_CHECKS]);
  assert.ok(Object.values(payload.checks).every(value => value === true));
});

test("approval command rejects unsafe storage keys and unknown characters", () => {
  assert.equal(parseOwnerAdminArgs(["approve", "LUNA", "../escape"]).ok, false);
  assert.equal(parseOwnerAdminArgs(["approve", "OTHER", key]).ok, false);
});

test("get arguments require a valid character and 32-character approval id", () => {
  const parsed = parseOwnerAdminArgs(["get", "LEO", "b".repeat(32)]);
  assert.equal(parsed.ok, true);
  assert.deepEqual(buildOwnerRequest("get", parsed), {
    mode: "character_anchor_get",
    character: "LEO",
    approvalId: "b".repeat(32)
  });
  assert.equal(parseOwnerAdminArgs(["get", "LUNA", "bad"]).ok, false);
});

test("CLI sends the exact allowed Worker Origin required by POST policy", () => {
  assert.equal(WORKER_ORIGIN, "https://madahisaeid200-glitch.github.io");
});

test("owner admin requires two distinct credentials and a safe HTTPS Worker URL", () => {
  const base = {
    LUNA_WORKER_URL: "https://orange-firefly-6434.madahisaeid200.workers.dev/",
    LUNA_ACCESS_TOKEN: "producer-secret",
    LUNA_OWNER_TOKEN: "owner-secret"
  };
  assert.equal(readOwnerAdminEnvironment(base).ok, true);
  assert.equal(readOwnerAdminEnvironment({ ...base, LUNA_OWNER_TOKEN: "producer-secret" }).ok, false);
  assert.equal(readOwnerAdminEnvironment({ ...base, LUNA_WORKER_URL: "http://orange-firefly-6434.madahisaeid200.workers.dev" }).ok, false);
  assert.equal(readOwnerAdminEnvironment({ ...base, LUNA_WORKER_URL: "https://attacker.example/" }).ok, false);
  assert.equal(readOwnerAdminEnvironment({ ...base, LUNA_WORKER_URL: "https://attacker.workers.dev/" }).ok, false);
  assert.equal(readOwnerAdminEnvironment({ ...base, LUNA_WORKER_URL: "http://localhost:8787/" }).ok, true);
  assert.equal(readOwnerAdminEnvironment({ ...base, LUNA_WORKER_URL: "https://user:pass@example.workers.dev" }).ok, false);
  assert.equal(readOwnerAdminEnvironment({ ...base, LUNA_OWNER_TOKEN: "" }).ok, false);
});

test("owner credential requests refuse redirects to prevent credential forwarding", () => {
  const options = buildOwnerFetchOptions({
    accessToken: "producer-secret",
    ownerToken: "owner-secret"
  }, { mode: "character_anchor_get" });
  assert.equal(options.redirect, "error");
  assert.equal(options.method, "POST");
  assert.equal(options.headers.Authorization, "Bearer producer-secret");
  assert.equal(options.headers["X-LUNA-Owner-Token"], "Bearer owner-secret");
});
