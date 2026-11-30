const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const SHA256 = /^[a-f0-9]{64}$/;
const BOUND_FIELDS = [
  "character_id", "candidate_id", "reference_sha256", "approval_record_id",
  "source_lineage_id", "operation", "provider", "model", "request_id"
];
const CLAIM_FIELDS = new Set([
  "budget_id", "expected_revision", ...BOUND_FIELDS, "estimated_cost_usd"
]);

function result(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}
function deny(code, status = 409) {
  return { ok: false, code, generationStarted: false, retryable: false, httpStatus: status };
}

/**
 * SQLite-backed Durable Object for atomic one-shot budget consumption.
 * Budget records must be provisioned through a separate trusted administrative
 * path. This class intentionally exposes no public budget-creation endpoint.
 */
export class GenerationBudgetDO {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    if (request.method !== "POST") return result({ error: "POST required." }, 405);
    const url = new URL(request.url);
    if (url.pathname !== "/claim") return result({ error: "Not found." }, 404);

    let input;
    try { input = await request.json(); }
    catch { return result({ error: "Invalid JSON." }, 400); }

    const claimed = await this.claim(input);
    const status = claimed.httpStatus || (claimed.ok ? 200 : 409);
    const { httpStatus, ...body } = claimed;
    return result(body, status);
  }

  async claim(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) return deny("INVALID_REQUEST", 400);
    if (Object.keys(input).some(key => !CLAIM_FIELDS.has(key))) return deny("UNKNOWN_CLAIM_FIELD", 400);
    const required = ["budget_id", "expected_revision", "request_id", ...BOUND_FIELDS.filter(k => k !== "request_id"), "estimated_cost_usd"];
    for (const key of required) {
      if (input[key] === undefined || input[key] === null || input[key] === "") {
        return deny("CLAIM_FIELD_MISSING_" + key.toUpperCase(), 400);
      }
    }
    if (typeof input.budget_id !== "string" || input.budget_id.length > 128 ||
        !Number.isInteger(input.expected_revision) || input.expected_revision < 1 ||
        typeof input.request_id !== "string" || input.request_id.length > 128) {
      return deny("INVALID_CLAIM_METADATA", 400);
    }
    if (!["LUNA", "LEO"].includes(input.character_id) ||
        !SHA256.test(input.reference_sha256) ||
        !["source_linked_edit", "image_to_video"].includes(input.operation) ||
        typeof input.provider !== "string" || typeof input.model !== "string" ||
        !Number.isFinite(input.estimated_cost_usd) || input.estimated_cost_usd <= 0) {
      return deny("INVALID_CLAIM_BINDING", 400);
    }

    try {
      return await this.ctx.storage.transaction(async txn => {
        const key = "generation-budget:" + input.budget_id;
        const budget = await txn.get(key);
        if (!budget) return deny("BUDGET_NOT_FOUND", 404);
        if (budget.status !== "ACTIVE") return deny("BUDGET_ALREADY_CLAIMED_OR_INACTIVE");
        if (budget.revision !== input.expected_revision) return deny("BUDGET_REVISION_CONFLICT");
        if (budget.budget_id !== input.budget_id ||
            budget.max_requests !== 1 ||
            !Number.isFinite(Date.parse(budget.expires_at)) ||
            Date.parse(budget.expires_at) <= Date.now()) return deny("BUDGET_INVALID_OR_EXPIRED");
        if (!Number.isFinite(budget.max_cost_usd) || budget.max_cost_usd <= 0 ||
            input.estimated_cost_usd > budget.max_cost_usd) return deny("COST_LIMIT_EXCEEDED");

        for (const field of BOUND_FIELDS) {
          if (input[field] !== budget[field]) return deny("BUDGET_BINDING_MISMATCH_" + field.toUpperCase());
        }

        const consumedAt = new Date().toISOString();
        await txn.put(key, {
          ...budget,
          status: "CONSUMED",
          revision: budget.revision + 1,
          consumed_request_id: input.request_id,
          consumed_at: consumedAt,
          consumed_cost_usd: input.estimated_cost_usd
        });
        return {
          ok: true,
          code: "ONE_SHOT_BUDGET_CONSUMED_GENERATION_NOT_STARTED",
          budget_id: budget.budget_id,
          request_id: input.request_id,
          revision: budget.revision + 1,
          generationStarted: false,
          retryable: false
        };
      });
    } catch {
      // Unknown transaction outcome is never treated as permission to retry or generate.
      return deny("ATOMIC_BUDGET_STORE_UNAVAILABLE", 503);
    }
  }
}
