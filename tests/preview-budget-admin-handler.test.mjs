import assert from "node:assert/strict";
import { handlePreviewBudgetAdmin } from "../diagnostics/preview-budget-admin-handler.mjs";

const now = Date.now();
const digest = "d".repeat(64);
const input = {
  budget_id: "BUDGET-PREVIEW-ROUTE-001",
  character_id: "LEO",
  candidate_id: "LEO-APPROVED-ROUTE",
  reference_sha256: digest,
  approval_record_id: "APPROVAL-ROUTE-001",
  source_lineage_id: "LINEAGE-ROUTE-001",
  operation: "source_linked_edit",
  provider: "test-provider",
  model: "test-image-model",
  request_id: "REQUEST-PREVIEW-ROUTE-001",
  expires_at: new Date(now + 4 * 60_000).toISOString(),
  max_cost_usd: 0.02
};
const registry = {
  schema_version: 1,
  revision: 1,
  candidates: [{
    character_id: "LEO", candidate_id: input.candidate_id, sha256: digest,
    status: "APPROVED", approval_record_id: input.approval_record_id,
    source_lineage_id: input.source_lineage_id
  }],
  approvals: [{
    approval_record_id: input.approval_record_id, status: "APPROVED",
    character_id: "LEO", candidate_id: input.candidate_id, sha256: digest,
    approved_by: "explicit-test-approval", approved_at: new Date(now - 60_000).toISOString()
  }],
  lineage: [{
    lineage_id: input.source_lineage_id, character_id: "LEO",
    candidate_id: input.candidate_id, operation: "original_capture", parent_sha256: null
  }]
};
const policy = {
  maxCostUsd: 0.03,
  maxLifetimeMs: 5 * 60_000,
  allowedProviders: [{ provider: "test-provider", models: ["test-image-model"] }]
};
const calls = [];
const stub = {
  async provision(record, actor) {
    calls.push({ method: "provision", record, actor });
    return { ok: true, code: "BUDGET_PROVISIONED_GENERATION_NOT_STARTED", generationStarted: false, budget_id: record.budget_id, revision: record.revision };
  },
  async revoke(budgetId, revision, actor, reason) {
    calls.push({ method: "revoke", budgetId, revision, actor, reason });
    return { ok: true, code: "BUDGET_REVOKED_GENERATION_NOT_STARTED", generationStarted: false, budget_id: budgetId, revision: revision + 1 };
  }
};
const binding = {
  idFromName(name) { assert.equal(name, "luna-preview-generation-budgets"); return "singleton-id"; },
  get(id) { assert.equal(id, "singleton-id"); return stub; }
};
const env = {
  PREVIEW_ADMIN_ALLOWED_EMAILS: "owner@example.com",
  PREVIEW_ACCESS_AUD: "preview-app-aud-test",
  LUNA_CHARACTER_REFERENCE_REGISTRY: JSON.stringify(registry),
  LUNA_BUDGET_POLICY: JSON.stringify(policy),
  GENERATION_BUDGETS: binding
};
const ownerCtx = { access: { aud: "preview-app-aud-test", getIdentity: async () => ({ email: " OWNER@EXAMPLE.COM " }) } };
const outsiderCtx = { access: { aud: "preview-app-aud-test", getIdentity: async () => ({ email: "outsider@example.com" }) } };
function request(pathname, body, method = "POST", contentType = "application/json") {
  return new Request("https://preview.example.com" + pathname, {
    method,
    headers: contentType ? { "content-type": contentType } : {},
    body: method === "GET" ? undefined : typeof body === "string" ? body : JSON.stringify(body)
  });
}

assert.equal(await handlePreviewBudgetAdmin(request("/health", {}), env, ownerCtx), null);

let response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input), env, {}
);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "CLOUDFLARE_ACCESS_CONTEXT_REQUIRED");
assert.equal(calls.length, 0);

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input), env, outsiderCtx
);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "PREVIEW_ADMIN_NOT_ALLOWLISTED");
assert.equal(calls.length, 0);

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input),
  env,
  { access: { aud: "wrong-access-app-aud", getIdentity: async () => ({ email: "owner@example.com" }) } }
);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "PREVIEW_ACCESS_AUDIENCE_MISMATCH");
assert.equal(calls.length, 0);

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input),
  { ...env, PREVIEW_ACCESS_AUD: "" },
  ownerCtx
);
assert.equal(response.status, 503);
assert.equal((await response.json()).code, "PREVIEW_ACCESS_AUDIENCE_NOT_CONFIGURED");
assert.equal(calls.length, 0);

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input), { ...env, GENERATION_BUDGETS: undefined }, ownerCtx
);
assert.equal(response.status, 503);
assert.equal((await response.json()).code, "PREVIEW_BUDGET_NAMESPACE_UNAVAILABLE");

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input), { ...env, LUNA_CHARACTER_REFERENCE_REGISTRY: "" }, ownerCtx
);
assert.equal(response.status, 503);
assert.equal((await response.json()).code, "TRUSTED_REGISTRY_OR_POLICY_UNAVAILABLE");

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input), env, ownerCtx
);
assert.equal(response.status, 200);
assert.equal((await response.json()).generationStarted, false);
assert.equal(calls[0].method, "provision");
assert.equal(calls[0].actor, "owner@example.com");
assert.equal(calls[0].record.created_by, "owner@example.com");

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/revoke", {
    budget_id: input.budget_id, expected_revision: 1, reason: "test cleanup"
  }), env, ownerCtx
);
assert.equal(response.status, 200);
assert.equal((await response.json()).generationStarted, false);
assert.deepEqual(calls[1], {
  method: "revoke", budgetId: input.budget_id, revision: 1,
  actor: "owner@example.com", reason: "test cleanup"
});

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/revoke", {
    budget_id: input.budget_id, expected_revision: 1, reason: "test", actor: "attacker"
  }), env, ownerCtx
);
assert.equal(response.status, 400);
assert.equal((await response.json()).code, "INVALID_REVOCATION_REQUEST");
assert.equal(calls.length, 2);

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input, "GET"), env, ownerCtx
);
assert.equal(response.status, 405);

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input, "POST", "text/plain"), env, ownerCtx
);
assert.equal(response.status, 415);

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", "not-json"), env, ownerCtx
);
assert.equal(response.status, 400);

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", "x".repeat(17 * 1024)), env, ownerCtx
);
assert.equal(response.status, 413);

// A truthful oversized Content-Length is rejected before body consumption.
const declaredOversize = new Request("https://preview.example.com/__admin/budgets/provision", {
  method: "POST",
  headers: { "content-type": "application/json", "content-length": String(17 * 1024) },
  body: "{}"
});
response = await handlePreviewBudgetAdmin(declaredOversize, env, ownerCtx);
assert.equal(response.status, 413);
assert.equal((await response.json()).code, "ADMIN_BODY_TOO_LARGE");

// Chunked/unknown-length bodies are capped while streaming and cancelled as
// soon as the cumulative byte count crosses the hard limit.
let oversizedStreamCancelled = false;
const oversizedStream = new ReadableStream({
  start(controller) {
    controller.enqueue(new Uint8Array(17 * 1024));
  },
  cancel() {
    oversizedStreamCancelled = true;
  }
});
const chunkedOversize = new Request("https://preview.example.com/__admin/budgets/provision", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: oversizedStream,
  duplex: "half"
});
response = await handlePreviewBudgetAdmin(chunkedOversize, env, ownerCtx);
assert.equal(response.status, 413);
assert.equal((await response.json()).code, "ADMIN_BODY_TOO_LARGE");
assert.equal(oversizedStreamCancelled, true);

// A malformed Content-Length is rejected rather than trusted.
const malformedLength = new Request("https://preview.example.com/__admin/budgets/provision", {
  method: "POST",
  headers: { "content-type": "application/json", "content-length": "not-a-number" },
  body: "{}"
});
response = await handlePreviewBudgetAdmin(malformedLength, env, ownerCtx);
assert.equal(response.status, 400);
assert.equal((await response.json()).code, "INVALID_CONTENT_LENGTH");


const unavailableBinding = {
  idFromName() { throw new Error("simulated namespace lookup failure"); },
  get() { throw new Error("must not be reached"); }
};
response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input),
  { ...env, GENERATION_BUDGETS: unavailableBinding },
  ownerCtx
);
assert.equal(response.status, 503);
assert.equal((await response.json()).code, "PREVIEW_BUDGET_STUB_UNAVAILABLE");

const rpcFailureBinding = {
  idFromName() { return "rpc-failure-id"; },
  get() {
    return {
      async provision() { throw new Error("simulated RPC outage"); },
      async revoke() { throw new Error("simulated RPC outage"); }
    };
  }
};
response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input),
  { ...env, GENERATION_BUDGETS: rpcFailureBinding },
  ownerCtx
);
assert.equal(response.status, 503);
assert.equal((await response.json()).code, "PREVIEW_BUDGET_PROVISION_RPC_FAILED");

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/revoke", {
    budget_id: input.budget_id, expected_revision: 1, reason: "test RPC outage"
  }),
  { ...env, GENERATION_BUDGETS: rpcFailureBinding },
  ownerCtx
);
assert.equal(response.status, 503);
assert.equal((await response.json()).code, "PREVIEW_BUDGET_REVOKE_RPC_FAILED");

const invalidRpcBinding = {
  idFromName() { return "invalid-rpc-id"; },
  get() {
    return {
      async provision() { return null; },
      async revoke() { return undefined; }
    };
  }
};
response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input),
  { ...env, GENERATION_BUDGETS: invalidRpcBinding },
  ownerCtx
);
assert.equal(response.status, 503);
assert.equal((await response.json()).code, "PREVIEW_BUDGET_PROVISION_RPC_INVALID_RESPONSE");

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/revoke", {
    budget_id: input.budget_id, expected_revision: 1, reason: "invalid RPC response"
  }),
  { ...env, GENERATION_BUDGETS: invalidRpcBinding },
  ownerCtx
);
assert.equal(response.status, 503);
assert.equal((await response.json()).code, "PREVIEW_BUDGET_REVOKE_RPC_INVALID_RESPONSE");

const malformedRpcBinding = {
  idFromName() { return "malformed-rpc-id"; },
  get() {
    return {
      async provision() {
        return {
          ok: true,
          code: "BUDGET_PROVISIONED_GENERATION_NOT_STARTED",
          generationStarted: false
        };
      },
      async revoke() {
        return {
          ok: false,
          code: "BAD_STATUS_CODE",
          httpStatus: 302,
          generationStarted: false,
          retryable: false
        };
      }
    };
  }
};
response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/provision", input),
  { ...env, GENERATION_BUDGETS: malformedRpcBinding },
  ownerCtx
);
assert.equal(response.status, 503, "RPC success must echo the exact budget ID and revision");
assert.equal((await response.json()).code, "PREVIEW_BUDGET_PROVISION_RPC_INVALID_RESPONSE");

response = await handlePreviewBudgetAdmin(
  request("/__admin/budgets/revoke", {
    budget_id: input.budget_id, expected_revision: 1, reason: "malformed status"
  }),
  { ...env, GENERATION_BUDGETS: malformedRpcBinding },
  ownerCtx
);
assert.equal(response.status, 503, "RPC failures must use an allowed failure status");
assert.equal((await response.json()).code, "PREVIEW_BUDGET_REVOKE_RPC_INVALID_RESPONSE");

assert.equal(calls.length, 2, "invalid and unauthenticated requests must never reach the Durable Object");
console.log("PREVIEW BUDGET ADMIN HTTP GATE: PASS (Access identity, allowlist, trusted config, JSON/size/method guards, exact revoke schema, internal RPC only)");
console.log("MOCK ROUTE TEST ONLY: no live Access application, Cloudflare namespace, secret, provider, or generation call.");
