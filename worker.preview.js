import worker from "./worker.js";
import { handlePreviewBudgetAdmin } from "./diagnostics/preview-budget-admin-handler.mjs";

// The admin surface exists only in this Preview entrypoint. Production's
// worker.js is not modified and does not import the admin handler.
export { GenerationBudgetDO } from "./diagnostics/generation-budget-do.mjs";

export default {
  async fetch(request, env, ctx) {
    const adminResponse = await handlePreviewBudgetAdmin(request, env, ctx);
    if (adminResponse) return adminResponse;
    return worker.fetch(request, env, ctx);
  }
};
