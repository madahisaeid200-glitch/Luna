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

assert.doesNotMatch(
  productionConfig,
  new RegExp('binding\\s*=\\s*["\\']' + binding + '["\\']'),
  'Character registry must never be attached to the top-level Production Worker by this Preview-only change'
);

assert.doesNotMatch(
  previewConfig,
  new RegExp('binding\\s*=\\s*["\\']' + binding + '["\\']'),
  'Preview KV must remain unconfigured until a dedicated Preview namespace ID is provisioned and reviewed'
);

assert.match(
  previewConfig,
  /Preview builds intentionally omit the production AI binding/i,
  'Preview configuration must retain its explicit non-production intent'
);

console.log('Preview registry isolation: no Production or Preview KV binding configured; fail-closed state preserved.');
