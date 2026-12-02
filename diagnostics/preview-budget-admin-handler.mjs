import accessModule from "./preview-admin-access.cjs";
import adminModule from "./generation-budget-admin.cjs";

const { resolvePreviewAdminIdentity } = accessModule;
const { prepareBudgetProvision } = adminModule;
const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};
const ADMIN_PATHS = new Set([
  "/__admin/budgets/provision",
  "/__admin/budgets/revoke"
]);
const MAX_BODY_BYTES = 16 * 1024;
const DO_INSTANCE_NAME = "luna-preview-generation-budgets";

function reply(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function parseJsonSetting(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeBudgetRpcResult(value, expected) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      typeof value.ok !== "boolean" ||
      typeof value.code !== "string" || !value.code.trim() ||
      value.generationStarted !== false) return null;

  if (value.ok) {
    if (value.code !== expected.successCode ||
        value.budget_id !== expected.budgetId ||
        value.revision !== expected.revision) return null;
    return {
      status: 200,
      body: {
        ok: true,
        code: value.code,
        budget_id: value.budget_id,
        revision: value.revision,
        generationStarted: false,
        retryable: false
      }
    };
  }

  const status = value.httpStatus === undefined ? 409 : value.httpStatus;
  if (![400, 404, 409, 503].includes(status) || value.retryable !== false) return null;
  return {
    status,
    body: {
      ok: false,
      code: value.code,
      generationStarted: false,
      retryable: false
    }
  };
}

async function readJsonBody(request) {
  const contentType = request.headers.get("content-type") || "";
  if (!/^application\/json(?:\s*;|\s*$)/i.test(contentType)) {
    return { ok: false, response: reply({ ok: false, code: "JSON_CONTENT_TYPE_REQUIRED", generationStarted: false }, 415) };
  }

  // Reject a declared oversized body before consuming any bytes. Content-Length
  // is only an early hint: the streaming counter below is the authoritative cap.
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return { ok: false, response: reply({ ok: false, code: "INVALID_CONTENT_LENGTH", generationStarted: false }, 400) };
    }
    if (Number(contentLength) > MAX_BODY_BYTES) {
      return { ok: false, response: reply({ ok: false, code: "ADMIN_BODY_TOO_LARGE", generationStarted: false }, 413) };
    }
  }

  if (!request.body) {
    return { ok: false, response: reply({ ok: false, code: "INVALID_ADMIN_JSON", generationStarted: false }, 400) };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) {
        await reader.cancel("Invalid request body chunk").catch(() => {});
        return { ok: false, response: reply({ ok: false, code: "INVALID_ADMIN_BODY", generationStarted: false }, 400) };
      }
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel("Admin request body limit exceeded").catch(() => {});
        return { ok: false, response: reply({ ok: false, code: "ADMIN_BODY_TOO_LARGE", generationStarted: false }, 413) };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, response: reply({ ok: false, code: "ADMIN_BODY_READ_FAILED", generationStarted: false }, 400) };
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let raw;
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, response: reply({ ok: false, code: "INVALID_ADMIN_BODY_ENCODING", generationStarted: false }, 400) };
  }
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false, response: reply({ ok: false, code: "INVALID_ADMIN_JSON", generationStarted: false }, 400) };
  }
}

/**
 * Preview-only administrative routes. Returns null for non-admin paths so the
 * caller can delegate to the regular Preview Worker. Production never imports
 * this module. All writes are internal Durable Object RPC calls; no generation
 * or provider call is made here.
 */
export async function handlePreviewBudgetAdmin(request, env, ctx) {
  const url = new URL(request.url);
  if (!ADMIN_PATHS.has(url.pathname)) return null;
  if (request.method !== "POST") {
    return reply({ ok: false, code: "POST_REQUIRED", generationStarted: false }, 405);
  }

  const allowedEmails = typeof env?.PREVIEW_ADMIN_ALLOWED_EMAILS === "string"
    ? env.PREVIEW_ADMIN_ALLOWED_EMAILS.split(",").map(value => value.trim()).filter(Boolean)
    : [];
  const auth = await resolvePreviewAdminIdentity(ctx?.access, allowedEmails);
  if (!auth.ok) {
    return reply({ ok: false, code: auth.code, generationStarted: false }, 403);
  }

  const expectedAccessAud = typeof env?.PREVIEW_ACCESS_AUD === "string"
    ? env.PREVIEW_ACCESS_AUD.trim()
    : "";
  if (!expectedAccessAud) {
    return reply({ ok: false, code: "PREVIEW_ACCESS_AUDIENCE_NOT_CONFIGURED", generationStarted: false }, 503);
  }
  if (typeof ctx?.access?.aud !== "string" || ctx.access.aud !== expectedAccessAud) {
    return reply({ ok: false, code: "PREVIEW_ACCESS_AUDIENCE_MISMATCH", generationStarted: false }, 403);
  }

  if (!env?.GENERATION_BUDGETS ||
      typeof env.GENERATION_BUDGETS.idFromName !== "function" ||
      typeof env.GENERATION_BUDGETS.get !== "function") {
    return reply({ ok: false, code: "PREVIEW_BUDGET_NAMESPACE_UNAVAILABLE", generationStarted: false }, 503);
  }

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const input = parsed.value;
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return reply({ ok: false, code: "INVALID_ADMIN_REQUEST", generationStarted: false }, 400);
  }

  let stub;
  try {
    stub = env.GENERATION_BUDGETS.get(
      env.GENERATION_BUDGETS.idFromName(DO_INSTANCE_NAME)
    );
  } catch {
    return reply({ ok: false, code: "PREVIEW_BUDGET_STUB_UNAVAILABLE", generationStarted: false }, 503);
  }
  if (!stub) {
    return reply({ ok: false, code: "PREVIEW_BUDGET_STUB_UNAVAILABLE", generationStarted: false }, 503);
  }

  if (url.pathname === "/__admin/budgets/provision") {
    const registry = parseJsonSetting(env.LUNA_CHARACTER_REFERENCE_REGISTRY);
    const policy = parseJsonSetting(env.LUNA_BUDGET_POLICY);
    if (!registry || !policy) {
      return reply({ ok: false, code: "TRUSTED_REGISTRY_OR_POLICY_UNAVAILABLE", generationStarted: false }, 503);
    }
    const proposal = prepareBudgetProvision(input, registry, policy, {
      actor: auth.principal.actor,
      atomicUniquenessEnforced: true
    });
    if (!proposal.ok) return reply(proposal, 400);
    if (typeof stub.provision !== "function") {
      return reply({ ok: false, code: "PREVIEW_BUDGET_PROVISION_RPC_UNAVAILABLE", generationStarted: false }, 503);
    }
    let persisted;
    try {
      persisted = await stub.provision(proposal.record, auth.principal.actor);
    } catch {
      return reply({ ok: false, code: "PREVIEW_BUDGET_PROVISION_RPC_FAILED", generationStarted: false }, 503);
    }
    const normalized = normalizeBudgetRpcResult(persisted, {
      successCode: "BUDGET_PROVISIONED_GENERATION_NOT_STARTED",
      budgetId: proposal.record.budget_id,
      revision: proposal.record.revision
    });
    if (!normalized) {
      return reply({ ok: false, code: "PREVIEW_BUDGET_PROVISION_RPC_INVALID_RESPONSE", generationStarted: false }, 503);
    }
    return reply(normalized.body, normalized.status);
  }

  const allowedKeys = new Set(["budget_id", "expected_revision", "reason"]);
  if (Object.keys(input).some(key => !allowedKeys.has(key)) ||
      typeof input.budget_id !== "string" ||
      !Number.isInteger(input.expected_revision) ||
      typeof input.reason !== "string") {
    return reply({ ok: false, code: "INVALID_REVOCATION_REQUEST", generationStarted: false }, 400);
  }
  if (typeof stub.revoke !== "function") {
    return reply({ ok: false, code: "PREVIEW_BUDGET_REVOKE_RPC_UNAVAILABLE", generationStarted: false }, 503);
  }
  let revoked;
  try {
    revoked = await stub.revoke(
      input.budget_id,
      input.expected_revision,
      auth.principal.actor,
      input.reason
    );
  } catch {
    return reply({ ok: false, code: "PREVIEW_BUDGET_REVOKE_RPC_FAILED", generationStarted: false }, 503);
  }
  const normalized = normalizeBudgetRpcResult(revoked, {
    successCode: "BUDGET_REVOKED_GENERATION_NOT_STARTED",
    budgetId: input.budget_id,
    revision: input.expected_revision + 1
  });
  if (!normalized) {
    return reply({ ok: false, code: "PREVIEW_BUDGET_REVOKE_RPC_INVALID_RESPONSE", generationStarted: false }, 503);
  }
  return reply(normalized.body, normalized.status);
}
