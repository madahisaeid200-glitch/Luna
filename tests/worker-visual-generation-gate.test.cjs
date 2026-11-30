const assert = require('node:assert/strict');
const fs = require('node:fs');

const worker = fs.readFileSync('worker.js', 'utf8');
assert.match(worker, /const rejectUnapprovedVisualGeneration = \(operation\) => json\(/,
  'Worker must define a shared server-side fail-closed visual generation barrier');
assert.match(worker, /code: "CHARACTER_REFERENCE_APPROVAL_REQUIRED"/,
  'Worker must return a stable reference-approval error code');
assert.match(worker, /generationStarted: false/,
  'Worker must explicitly confirm rejected requests did not start generation');
assert.match(worker, /registryConfigured: false/,
  'Worker must fail closed while the canonical reference registry is absent');

const routes = [
  ['video', 'image_to_video'],
  ['image_edit', 'source_linked_edit'],
  ['image', 'text_to_image']
];
for (const [mode, operation] of routes) {
  const marker = 'if (mode === "' + mode + '") {';
  const start = worker.indexOf(marker);
  assert.ok(start >= 0, 'Missing Worker route: ' + mode);
  const routeBody = worker.slice(start, start + 700);
  assert.match(routeBody, new RegExp('return (?:await )?rejectUnapprovedVisualGeneration\\("' + operation + '"\\);'),
    mode + ' must be rejected before any provider work');
  const guard = routeBody.indexOf('return rejectUnapprovedVisualGeneration');
  const providerCalls = [
    routeBody.indexOf('fetch('),
    routeBody.indexOf('env.AI.run('),
    routeBody.indexOf('wanFetch(')
  ].filter(index => index >= 0);
  if (providerCalls.length) {
    assert.ok(providerCalls.every(index => guard < index),
      mode + ' must reject before all provider/network calls');
  }
}

assert.match(worker, /if \(mode === "video_health"\)/,
  'Non-generative video health diagnostics must remain available');
assert.match(worker, /if \(mode === "image_ping"\)/,
  'Non-generative image transport diagnostics must remain available');

console.log('Worker visual-generation barrier: all static assertions passed.');
console.log('Image, image-edit, and image-to-video requests fail closed before provider calls.');
