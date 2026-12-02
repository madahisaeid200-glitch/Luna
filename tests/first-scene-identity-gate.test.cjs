'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('producer.html', 'utf8');

const qaStart = html.indexOf("const qa=validateLunaImageQa(analysis,true);");
const qaEnd = html.indexOf("}catch(e){", qaStart);
assert.ok(qaStart >= 0 && qaEnd > qaStart, 'Missing first-scene QA handler');
const firstSceneQa = html.slice(qaStart, qaEnd);
assert.match(firstSceneQa, /const identityQa=validateLunaIdentityContinuity\(analysis\)/,
  'First scene must require both character identity results');
assert.match(firstSceneQa, /const approvedAnchorsAvailable=false/,
  'Unconfigured approved anchors must fail closed, not be inferred from browser state');
assert.match(firstSceneQa, /firstScenePass=qa\.pass&&identityQa\.pass&&approvedAnchorsAvailable/,
  'First scene must require visual QA, both face matches, and approved anchor availability');
assert.match(firstSceneQa, /generateMoreScenes'\)\.disabled=!firstScenePass/,
  'Failed first-scene identity gate must disable subsequent scenes');
assert.match(firstSceneQa, /makePreviewVideo'\)\.disabled=!firstScenePass/,
  'Failed first-scene identity gate must disable video preview');

const fallbackStart = html.indexOf('}catch(editError){');
const fallbackEnd = html.indexOf('\n        const dataUrl=', fallbackStart);
assert.ok(fallbackStart >= 0 && fallbackEnd > fallbackStart, 'Missing reference-edit error handler');
const referenceEditFailure = html.slice(fallbackStart, fallbackEnd);
assert.match(referenceEditFailure, /throw new Error\(/,
  'Reference-edit failure must stop the scene rather than silently continue');
assert.doesNotMatch(referenceEditFailure, /mode:\s*'image'\s*,\s*script:\s*prompt/,
  'Reference-edit failure must never fall back to independent text-to-image generation');

console.log('PASS: first-scene identity and reference-edit fallback gates fail closed.');