import assert from "node:assert/strict";
import previewWorker, { GenerationBudgetDO } from "../worker.preview.js";

assert.equal(typeof previewWorker.fetch, "function", "Preview entrypoint must re-export the existing Worker handler");
assert.equal(typeof GenerationBudgetDO, "function", "Preview entrypoint must expose the SQLite Durable Object class");


const adminRequest = () => new Request("https://isolated-preview.example/__admin/budgets/provision", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: "{}"
});

let response = await previewWorker.fetch(adminRequest(), {}, {});
assert.equal(response.status, 403, "Preview admin route must fail closed without same-invocation Access identity");
let payload = await response.json();
assert.equal(payload.code, "CLOUDFLARE_ACCESS_CONTEXT_REQUIRED");
assert.equal(payload.generationStarted, false);

response = await previewWorker.fetch(adminRequest(), {
  PREVIEW_ADMIN_ALLOWED_EMAILS: "owner@example.com",
  PREVIEW_ACCESS_AUD: "preview-app-aud-test"
}, {
  access: { aud: "preview-app-aud-test", getIdentity: async () => ({ email: "owner@example.com" }) }
});
assert.equal(response.status, 503, "authenticated route must stop when isolated namespace is not configured");
payload = await response.json();
assert.equal(payload.code, "PREVIEW_BUDGET_NAMESPACE_UNAVAILABLE");
assert.equal(payload.generationStarted, false);

console.log("PREVIEW ENTRYPOINT ROUTING: PASS (Worker handler and GenerationBudgetDO class resolve at runtime).");
console.log("ENTRYPOINT MOCK TEST ONLY: no Cloudflare Access application, namespace, provider, or Worker deployment was used.");
