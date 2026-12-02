'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const production = fs.readFileSync('wrangler.toml', 'utf8');
const productionWorker = fs.readFileSync('worker.js', 'utf8');
const preview = fs.readFileSync('wrangler.preview.toml', 'utf8');
const previewEntry = fs.readFileSync('worker.preview.js', 'utf8');
const doModule = fs.readFileSync('diagnostics/generation-budget-do.mjs', 'utf8');

// Static assertions below verify isolation; the ESM wrapper is imported by a separate runtime smoke test.

assert.match(preview, /^name = "luna-preview-budget-isolated"$/m);
assert.match(preview, /^main = "worker\.preview\.js"$/m);
assert.match(preview, /^workers_dev = true$/m);
assert.match(preview, /^\[\[durable_objects\.bindings\]\]$/m);
assert.match(preview, /^name = "GENERATION_BUDGETS"$/m);
assert.match(preview, /^class_name = "GenerationBudgetDO"$/m);
assert.match(preview, /^\\[\\[previews\\.durable_objects\\.bindings\\]\\]$/m,
  'Preview must declare the env binding separately from the isolated Worker top-level binding');
const previewBindingBlock = preview.split('[[previews.durable_objects.bindings]]')[1]?.split('\\n\\n')[0] || '';
assert.match(previewBindingBlock, /name = "GENERATION_BUDGETS"/);
assert.match(previewBindingBlock, /class_name = "GenerationBudgetDO"/);
assert.match(preview, /^\[\[migrations\]\]$/m);
assert.match(preview, /^new_sqlite_classes = \["GenerationBudgetDO"\]$/m);
assert.match(previewEntry, /export \{ GenerationBudgetDO \} from "\.\/diagnostics\/generation-budget-do\.mjs"/);
assert.match(doModule, /export class GenerationBudgetDO/);
assert.match(doModule, /import \{ DurableObject \} from ["']cloudflare:workers["']/);
assert.match(doModule, /export class GenerationBudgetDO extends DurableObject/);
assert.doesNotMatch(doModule, /\btxn\.(?:get|put|delete|list)\(/, 'SQLite transaction code must use ctx.storage, not the obsolete txn object');
assert.equal((doModule.match(/this\.ctx\.storage\.transaction\(async \(\) =>/g) || []).length, 3,
  'provision, claim, and revoke must all use the SQLite transaction callback with ctx.storage operations');

assert.doesNotMatch(preview, /^\[\[kv_namespaces\]\]/m, 'Preview must not bind Production or unverified registry KV');
assert.doesNotMatch(preview, /^\[ai\]/m, 'Preview must not attach Workers AI');
assert.doesNotMatch(preview, /binding\s*=\s*"AI"/, 'Preview must not inherit Production AI');
assert.doesNotMatch(production, /GENERATION_BUDGETS|GenerationBudgetDO/, 'Production Wrangler config must remain free of Preview budget namespace bindings');
assert.match(production, /^name = "orange-firefly-6434"$/m, 'Production Worker name must remain unchanged');
assert.match(production, /^main = "worker\.js"$/m, 'Production entrypoint must remain unchanged');
assert.doesNotMatch(productionWorker, /preview-budget-admin-handler|handlePreviewBudgetAdmin/, 'Production Worker must not import or invoke Preview admin routes');

console.log('PREVIEW DURABLE OBJECT CONFIG: PASS (dedicated Worker name, SQLite migration, exported class, no AI/KV, Production config unchanged).');
console.log('CONFIGURATION TEST ONLY: no Cloudflare namespace was provisioned and no Worker was deployed.');
