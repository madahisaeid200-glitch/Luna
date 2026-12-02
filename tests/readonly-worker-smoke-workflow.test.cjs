const fs = require('node:fs');
const assert = require('node:assert/strict');

const workflow = fs.readFileSync('.github/workflows/check-worker.yml', 'utf8');

assert.match(workflow, /name: LUNA Worker read-only health and auth smoke/);
assert.match(workflow, /workflow_dispatch:/);
assert.match(workflow, /healthResponse = await fetch\(url/);
assert.match(workflow, /mode: 'ping'/);
assert.match(workflow, /LUNA_INVALID_READONLY_SMOKE_TOKEN/);
assert.match(workflow, /providerInvoked: false/);
assert.match(workflow, /generationRequested: false/);

const fetchCalls = workflow.match(/\bfetch\(/g) || [];
assert.equal(fetchCalls.length, 2,
  'Read-only smoke must make exactly one health GET and one rejected dummy-token POST');

assert.doesNotMatch(workflow, /mode\s*:\s*['"](?:image|image_edit|image_ping|video|analyze_image|tts)['"]/i,
  'Read-only smoke must never invoke image, edit, video, analysis, or TTS routes');
assert.doesNotMatch(workflow, /FLUX|Workers AI|CLOUDFLARE_API_TOKEN|image_edit/i,
  'Read-only smoke must not contain provider, generation, or deployment credentials');

console.log('PASS: Worker smoke workflow is restricted to health and rejected dummy-token checks.');
