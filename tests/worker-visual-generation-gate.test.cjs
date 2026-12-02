const assert = require('node:assert/strict');
const fs = require('node:fs');

const worker = fs.readFileSync('worker.js', 'utf8');
assert.match(worker, /const checkCharacterReferenceRegistry = async \(operation(?:, referenceMetadata = body, trustedRegistry = null)?\) =>/,
  'Worker must load the canonical registry from a server-side binding');
assert.match(worker, /const rejectUnapprovedVisualGeneration = async \(operation\) =>/,
  'Worker must keep a separate fail-closed visual-generation barrier');
assert.match(worker, /GENERATION_BUDGET_AUTHORIZATION_REQUIRED/,
  'Even verified identity references must remain locked without a separate budget authorization');
assert.match(worker, /generationStarted: false/,
  'Worker must explicitly confirm rejected requests did not start generation');
assert.match(worker, /env\.LUNA_CHARACTER_REFERENCE_REGISTRY/,
  'Worker must use only the server-side registry binding');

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
  const guard = routeBody.indexOf('return await rejectUnapprovedVisualGeneration');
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
