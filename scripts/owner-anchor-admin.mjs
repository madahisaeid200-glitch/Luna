#!/usr/bin/env node
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { pathToFileURL } from "node:url";

export const WORKER_ORIGIN = "https://madahisaeid200-glitch.github.io";

export const REQUIRED_CHECKS = Object.freeze([
  "faceAppearanceReviewed",
  "hairAndStyleReviewed",
  "neckAndBodyContinuityReviewed",
  "bodyProportionsReviewed",
  "handsAndAnatomyReviewed",
  "lightingAndImageQualityReviewed",
  "characterDistinctnessReviewed"
]);

const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const APPROVAL_ID = /^[a-f0-9]{32}$/;

export function parseOwnerAdminArgs(argv) {
  const [command, character, identifier, extra] = argv;
  if (extra !== undefined) return { ok: false, error: "Too many arguments." };
  if (command === "--help" || command === "-h" || !command) return { ok: true, help: true };
  if (command === "approve") {
    if (!["LUNA", "LEO"].includes(character) || typeof identifier !== "string") {
      return { ok: false, error: "Usage: approve <LUNA|LEO> <storageKey>" };
    }
    const match = identifier.match(/^episodes\/([a-zA-Z0-9][a-zA-Z0-9._-]{0,127})\/assets\/([a-zA-Z0-9][a-zA-Z0-9._-]{0,127})\/([a-f0-9]{64})$/);
    if (!match) return { ok: false, error: "storageKey format is invalid." };
    return { ok: true, command, character, storageKey: identifier, episodeId: match[1], assetId: match[2], sha256: match[3] };
  }
  if (command === "get") {
    if (!["LUNA", "LEO"].includes(character) || !APPROVAL_ID.test(identifier || "")) {
      return { ok: false, error: "Usage: get <LUNA|LEO> <32-character approvalId>" };
    }
    return { ok: true, command, character, approvalId: identifier };
  }
  return { ok: false, error: "Command must be approve, get, or --help." };
}

export function readOwnerAdminEnvironment(env = process.env) {
  const workerUrl = env.LUNA_WORKER_URL || "";
  const accessToken = env.LUNA_ACCESS_TOKEN || "";
  const ownerToken = env.LUNA_OWNER_TOKEN || "";
  if (!workerUrl || !accessToken || !ownerToken) {
    return { ok: false, error: "Set LUNA_WORKER_URL, LUNA_ACCESS_TOKEN, and LUNA_OWNER_TOKEN in your local environment." };
  }
  let parsed;
  try { parsed = new URL(workerUrl); } catch {
    return { ok: false, error: "LUNA_WORKER_URL must be a valid HTTPS URL." };
  }
  const localHost = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  const allowedWorkerHost = parsed.hostname === "orange-firefly-6434.madahisaeid200.workers.dev" || localHost;
  if (!allowedWorkerHost || (parsed.protocol !== "https:" && !localHost)) {
    return { ok: false, error: "LUNA_WORKER_URL must use the configured LUNA Worker host over HTTPS (localhost is allowed for local tests)." };
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    return { ok: false, error: "LUNA_WORKER_URL must not contain credentials, query parameters, or a fragment." };
  }
  if (accessToken === ownerToken) {
    return { ok: false, error: "LUNA_ACCESS_TOKEN and LUNA_OWNER_TOKEN must be different values." };
  }
  return { ok: true, workerUrl: parsed.toString(), accessToken, ownerToken };
}

export function buildOwnerFetchOptions(config, body) {
  return {
    method: "POST",
    redirect: "error",
    headers: {
      "Authorization": "Bearer " + config.accessToken,
      "X-LUNA-Owner-Token": "Bearer " + config.ownerToken,
      "Content-Type": "application/json",
      "Origin": WORKER_ORIGIN
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000)
  };
}

export function buildOwnerRequest(command, args) {
  if (command === "approve") {
    return {
      mode: "character_anchor_approve",
      character: args.character,
      decision: "APPROVE",
      storageKey: args.storageKey,
      checks: Object.fromEntries(REQUIRED_CHECKS.map(key => [key, true]))
    };
  }
  if (command === "get") {
    return { mode: "character_anchor_get", character: args.character, approvalId: args.approvalId };
  }
  throw new Error("Unsupported owner command.");
}

async function askYesNo(rl, question) {
  const answer = (await rl.question(question + " [y/N] ")).trim().toLowerCase();
  return answer === "y" || answer === "yes";
}

async function run() {
  const parsed = parseOwnerAdminArgs(process.argv.slice(2));
  if (parsed.help) {
    stdout.write([
      "LUNA owner anchor admin (Node.js 18+)",
      "",
      "  node scripts/owner-anchor-admin.mjs approve <LUNA|LEO> <storageKey>",
      "  node scripts/owner-anchor-admin.mjs get <LUNA|LEO> <approvalId>",
      "",
      "Required local environment: LUNA_WORKER_URL, LUNA_ACCESS_TOKEN, LUNA_OWNER_TOKEN",
      "Secrets are read only from environment variables and are never printed or written.",
      ""
    ].join("\n"));
    return;
  }
  if (!parsed.ok) throw new Error(parsed.error);

  const config = readOwnerAdminEnvironment();
  if (!config.ok) throw new Error(config.error);

  const rl = createInterface({ input: stdin, output: stdout });
  try {
    if (parsed.command === "approve") {
      stdout.write("\nOwner review is an explicit human attestation, not AI identity verification.\n");
      stdout.write("Asset: " + parsed.assetId + "\nCharacter: " + parsed.character + "\nSHA-256: " + parsed.sha256 + "\n\n");
      for (const key of REQUIRED_CHECKS) {
        const label = key.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase());
        if (!await askYesNo(rl, "Confirm " + label + " has been visually reviewed")) {
          throw new Error("Review not completed; no approval request was sent.");
        }
      }
      const expected = "APPROVE " + parsed.character + " " + parsed.assetId + " " + parsed.sha256;
      const confirmation = (await rl.question("\nType exactly:\n" + expected + "\n> ")).trim();
      if (confirmation !== expected) throw new Error("Confirmation did not match; no approval request was sent.");
    } else {
      const expected = "GET " + parsed.character + " " + parsed.approvalId;
      const confirmation = (await rl.question("Type exactly " + expected + " to retrieve the approval record: ")).trim();
      if (confirmation !== expected) throw new Error("Confirmation did not match; no request was sent.");
    }
  } finally {
    rl.close();
  }

  const body = buildOwnerRequest(parsed.command, parsed);
  let response;
  try {
    response = await fetch(config.workerUrl, buildOwnerFetchOptions(config, body));
  } catch {
    throw new Error("Worker request failed before a response was received. Check the URL and network; credentials were not displayed.");
  }

  const raw = await response.text();
  if (raw.length > 32_000) throw new Error("Worker response exceeded the local safety limit.");
  let result;
  try { result = JSON.parse(raw); } catch {
    throw new Error("Worker returned a non-JSON response (HTTP " + response.status + ").");
  }
  if (!response.ok || result?.ok !== true) {
    const code = typeof result?.code === "string" ? result.code : "OWNER_REQUEST_FAILED";
    throw new Error("Owner request rejected (HTTP " + response.status + ", " + code + "). No credentials were displayed.");
  }
  // Never print the asset data URL or either credential.
  stdout.write(JSON.stringify(result.approval, null, 2) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch(error => {
    console.error("LUNA owner admin: " + String(error?.message || "operation failed"));
    process.exitCode = 1;
  });
}
