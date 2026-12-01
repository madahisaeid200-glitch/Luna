import assert from "node:assert/strict";
import previewWorker, { GenerationBudgetDO } from "../worker.preview.js";

assert.equal(typeof previewWorker.fetch, "function", "Preview entrypoint must re-export the existing Worker handler");
assert.equal(typeof GenerationBudgetDO, "function", "Preview entrypoint must expose the SQLite Durable Object class");

console.log("PREVIEW ENTRYPOINT IMPORT: PASS (Worker handler and GenerationBudgetDO class resolve at runtime).");
console.log("IMPORT SMOKE TEST ONLY: no Cloudflare namespace was provisioned and no Worker was deployed.");
