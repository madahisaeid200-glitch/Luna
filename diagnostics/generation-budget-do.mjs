import { DurableObject } from "cloudflare:workers";

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const SHA256 = /^[a-f0-9]{64}$/;
const BOUND_FIELDS = [
  "character_id", "candidate_id", "reference_sha256", "approval_record_id",
  "source_lineage_id", "operation", "provider", "model", "request_id"
];
const CLAIM_FIELDS = new Set([
  "budget_id", "expected_revision", ...BOUND_FIELDS, "estimated_cost_usd"
]);
const BUDGET_FIELDS = new Set([
  "budget_id", "status", "revision", "character_id", "candidate_id",
  "reference_sha256", "approval_record_id", "source_lineage_id", "operation",
  "provider", "model", "request_id", "max_requests", "expires_at",
  "max_cost_usd", "created_at", "created_by"
]);
const CONSUMED_FIELDS = new Set([
  ...BUDGET_FIELDS, "consumed_request_id", "consumed_at", "consumed_cost_usd"
]);
const REVOKED_FIELDS = new Set([
  ...BUDGET_FIELDS, "revoked_at", "revoked_by", "revocation_reason"
]);
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/;
const validId = value => typeof value === "string" && SAFE_ID.test(value);

function validStoredBudget(budget) {
  if (!budget || typeof budget !== "object" || Array.isArray(budget)) return false;
  const allowed = budget.status === "CONSUMED" ? CONSUMED_FIELDS :
    budget.status === "REVOKED" ? REVOKED_FIELDS : BUDGET_FIELDS;
  if (Object.keys(budget).length !== allowed.size ||
      Object.keys(budget).some(key => !allowed.has(key))) return false;
  if (!["ACTIVE", "CONSUMED", "REVOKED"].includes(budget.status) ||
      !validId(budget.budget_id) ||
      !Number.isInteger(budget.revision) || budget.revision < 1 ||
      !["LUNA", "LEO"].includes(budget.character_id) ||
      !validId(budget.candidate_id) ||
      !SHA256.test(budget.reference_sha256) ||
      !validId(budget.approval_record_id) ||
      !validId(budget.source_lineage_id) ||
      !["source_linked_edit", "image_to_video"].includes(budget.operation) ||
      typeof budget.provider !== "string" || !budget.provider.trim() || budget.provider.length > 128 ||
      typeof budget.model !== "string" || !budget.model.trim() || budget.model.length > 256 ||
      !validId(budget.request_id) || budget.max_requests !== 1 ||
      !Number.isFinite(Date.parse(budget.expires_at)) ||
      !Number.isFinite(budget.max_cost_usd) || budget.max_cost_usd <= 0 ||
      !Number.isFinite(Date.parse(budget.created_at)) ||
      typeof budget.created_by !== "string" || !budget.created_by.trim() || budget.created_by.length > 128) return false;
  if (budget.status === "CONSUMED") {
    return validId(budget.consumed_request_id) &&
      Number.isFinite(Date.parse(budget.consumed_at)) &&
      Number.isFinite(budget.consumed_cost_usd) && budget.consumed_cost_usd > 0 &&
      budget.consumed_cost_usd <= budget.max_cost_usd;
  }
  if (budget.status === "REVOKED") {
    return Number.isFinite(Date.parse(budget.revoked_at)) &&
      typeof budget.revoked_by === "string" && !!budget.revoked_by.trim() &&
      budget.revoked_by.length <= 128 &&
      typeof budget.revocation_reason === "string" && !!budget.revocation_reason.trim() &&
      budget.revocation_reason.length <= 500;
  }
  return true;
}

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
export class GenerationBudgetDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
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

  /**
   * Internal RPC-only provisioning primitive. There is intentionally no
   * /provision HTTP route: only a Worker with this DO binding may call it.
   * The caller must authenticate the operator and validate registry/policy
   * before invoking this method. Uniqueness is enforced inside this transaction.
   */
  async provision(record, actor) {
    if (!validStoredBudget(record) || record.status !== "ACTIVE" ||
        typeof actor !== "string" || !actor.trim() || actor.length > 128 ||
        record.created_by !== actor.trim()) {
      return deny("INVALID_PROVISIONED_BUDGET", 400);
    }
    try {
      return await this.ctx.storage.transaction(async () => {
        const budgetKey = "generation-budget:" + record.budget_id;
        const requestKey = "generation-budget-request:" + record.request_id;
        if (await this.ctx.storage.get(budgetKey)) return deny("BUDGET_ID_ALREADY_EXISTS", 409);
        if (await this.ctx.storage.get(requestKey)) return deny("REQUEST_ID_ALREADY_EXISTS", 409);
        const audit = {
          event_id: record.budget_id + ":1",
          event_type: "BUDGET_PROVISIONED",
          budget_id: record.budget_id,
          revision: record.revision,
          request_id: record.request_id,
          character_id: record.character_id,
          candidate_id: record.candidate_id,
          reference_sha256: record.reference_sha256,
          approval_record_id: record.approval_record_id,
          source_lineage_id: record.source_lineage_id,
          operation: record.operation,
          provider: record.provider,
          model: record.model,
          max_cost_usd: record.max_cost_usd,
          created_by: actor.trim(),
          occurred_at: record.created_at
        };
        await this.ctx.storage.put(budgetKey, record);
        await this.ctx.storage.put(requestKey, { budget_id: record.budget_id });
        await this.ctx.storage.put("generation-budget-audit:" + audit.event_id, audit);
        return {
          ok: true,
          code: "BUDGET_PROVISIONED_GENERATION_NOT_STARTED",
          budget_id: record.budget_id,
          revision: record.revision,
          generationStarted: false
        };
      });
    } catch {
      return deny("ATOMIC_BUDGET_STORE_UNAVAILABLE", 503);
    }
  }

  /**
   * Internal RPC-only revocation primitive. There is intentionally no HTTP
   * /revoke route. The caller must derive actor from the same invocation's
   * Cloudflare Access identity and enforce the explicit operator allowlist.
   */
  async revoke(budgetId, expectedRevision, actor, reason) {
    if (!validId(budgetId) || !Number.isInteger(expectedRevision) || expectedRevision < 1 ||
        typeof actor !== "string" || !actor.trim() || actor.length > 128 ||
        /[\x00-\x1f\x7f]/.test(actor) ||
        typeof reason !== "string" || !reason.trim() || reason.length > 500 ||
        /[\x00-\x1f\x7f]/.test(reason)) {
      return deny("INVALID_REVOCATION_METADATA", 400);
    }
    const normalizedActor = actor.trim();
    const normalizedReason = reason.trim();
    try {
      return await this.ctx.storage.transaction(async () => {
        const key = "generation-budget:" + budgetId;
        const current = await this.ctx.storage.get(key);
        if (!current) return deny("BUDGET_NOT_FOUND", 404);
        if (!validStoredBudget(current)) return deny("STORED_BUDGET_RECORD_INVALID", 409);
        if (current.status !== "ACTIVE") return deny("BUDGET_NOT_ACTIVE_FOR_REVOCATION", 409);
        if (current.revision !== expectedRevision) return deny("BUDGET_REVISION_CONFLICT", 409);

        const revokedAt = new Date().toISOString();
        const revoked = {
          ...current,
          status: "REVOKED",
          revision: current.revision + 1,
          revoked_at: revokedAt,
          revoked_by: normalizedActor,
          revocation_reason: normalizedReason
        };
        const audit = {
          event_id: budgetId + ":" + revoked.revision,
          event_type: "BUDGET_REVOKED",
          budget_id: budgetId,
          previous_revision: current.revision,
          revision: revoked.revision,
          request_id: current.request_id,
          character_id: current.character_id,
          candidate_id: current.candidate_id,
          reference_sha256: current.reference_sha256,
          approval_record_id: current.approval_record_id,
          source_lineage_id: current.source_lineage_id,
          operation: current.operation,
          provider: current.provider,
          model: current.model,
          revoked_by: normalizedActor,
          revocation_reason: normalizedReason,
          occurred_at: revokedAt
        };
        await this.ctx.storage.put(key, revoked);
        await this.ctx.storage.put("generation-budget-audit:" + audit.event_id, audit);
        return {
          ok: true,
          code: "BUDGET_REVOKED_GENERATION_NOT_STARTED",
          budget_id: budgetId,
          revision: revoked.revision,
          generationStarted: false,
          retryable: false
        };
      });
    } catch {
      return deny("ATOMIC_BUDGET_STORE_UNAVAILABLE", 503);
    }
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
      return await this.ctx.storage.transaction(async () => {
        const key = "generation-budget:" + input.budget_id;
        const budget = await this.ctx.storage.get(key);
        if (!budget) return deny("BUDGET_NOT_FOUND", 404);
        if (!validStoredBudget(budget)) return deny("STORED_BUDGET_RECORD_INVALID", 409);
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
        const nextRevision = budget.revision + 1;
        const consumedRecord = {
          ...budget,
          status: "CONSUMED",
          revision: nextRevision,
          consumed_request_id: input.request_id,
          consumed_at: consumedAt,
          consumed_cost_usd: input.estimated_cost_usd
        };
        const audit = {
          event_id: budget.budget_id + ":" + nextRevision,
          event_type: "BUDGET_CONSUMED",
          budget_id: budget.budget_id,
          previous_revision: budget.revision,
          revision: nextRevision,
          request_id: input.request_id,
          character_id: budget.character_id,
          candidate_id: budget.candidate_id,
          reference_sha256: budget.reference_sha256,
          approval_record_id: budget.approval_record_id,
          source_lineage_id: budget.source_lineage_id,
          operation: budget.operation,
          provider: budget.provider,
          model: budget.model,
          consumed_cost_usd: input.estimated_cost_usd,
          occurred_at: consumedAt
        };
        await this.ctx.storage.put(key, consumedRecord);
        await this.ctx.storage.put("generation-budget-audit:" + audit.event_id, audit);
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
