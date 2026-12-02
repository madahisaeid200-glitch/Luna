const assert = require('node:assert/strict');
const fs = require('node:fs');

const config = fs.readFileSync('wrangler.toml', 'utf8');
const binding = 'LUNA_CHARACTER_REFERENCE_REGISTRY';
const previewHeader = /^\[previews\]\s*$/m;
const previewMatch = config.match(previewHeader);

assert.ok(previewMatch, 'Wrangler Workers Previews block must remain present');

const previewStart = previewMatch.index;
const productionConfig = config.slice(0, previewStart);
const previewConfig = config.slice(previewStart);
const registryBinding = /binding\s*=\s*"LUNA_CHARACTER_REFERENCE_REGISTRY"/;

assert.match(
  productionConfig,
  /^\[ai\]\s*\nbinding\s*=\s*"AI"/m,
  'Existing Production AI binding must remain identifiable in the top-level configuration'
);

assert.doesNotMatch(
  productionConfig,
  registryBinding,
  'Character registry must never be attached to the top-level Production Worker by this Preview-only change'
);

assert.doesNotMatch(
  previewConfig,
  registryBinding,
  'Preview registry must remain unconfigured until a dedicated Preview namespace ID is provisioned and reviewed'
);

assert.doesNotMatch(
  config,
  /^\[\[kv_namespaces\]\]\s*$/m,
  'No top-level KV namespace may be introduced before a separately reviewed resource plan'
);

assert.doesNotMatch(
  previewConfig,
  /^\[\[previews\.kv_namespaces\]\]\s*$/m,
  'No Preview KV namespace may be bound until a dedicated Preview-only namespace ID is independently verified'
);

assert.doesNotMatch(
  previewConfig,
  /^\[previews\.ai\]\s*$/m,
  'Preview must not inherit or explicitly re-enable the Production AI binding'
);

assert.doesNotMatch(
  previewConfig,
  /binding\s*=\s*"AI"/,
  'Preview must remain free of the Production AI binding'
);

assert.match(
  previewConfig,
  /Preview builds intentionally omit the production AI binding/i,
  'Preview configuration must retain its explicit non-production intent'
);

console.log('Preview isolation: no Production KV, Preview KV, registry, or AI binding configured; fail-closed state preserved.');
