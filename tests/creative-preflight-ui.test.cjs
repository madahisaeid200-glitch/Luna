'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('producer.html', 'utf8');
const engine = fs.readFileSync('diagnostics/creative-preflight.js', 'utf8');
assert.match(html, /<script src="\.\/diagnostics\/creative-preflight\.js"><\/script>/);
assert.match(html, /id="creativeIntelligence"/);
for (const id of ['creativeHook','creativeEnding','creativeScenes','creativeVisualNotes','runCreativePreflight','creativePreflightResult']) {
  assert.ok(html.includes('id="'+id+'"'), 'Missing Producer creative preflight control: '+id);
}
assert.match(html, /identity_lock_confirmed:false/);
assert.match(html, /performance_prediction:\s*false|پیش‌بینی عملکرد اینستاگرام: انجام نمی‌شود/);
assert.match(html, /box\.textContent=lines\.join\('\\n'\)/);
assert.match(engine, /window\.LUNACreativePreflight = api/);
assert.doesNotMatch(engine, /fetch\s*\(|XMLHttpRequest|localStorage|sessionStorage/);
console.log('CREATIVE PREFLIGHT PRODUCER UI: PASS (browser engine, editable brief, identity remains blocked, no network/storage/generation)');
