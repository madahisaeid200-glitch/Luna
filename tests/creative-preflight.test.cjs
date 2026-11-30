'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { analyzeCreativeBrief, scoreBand } = require('../diagnostics/creative-preflight.cjs');

const brief = {
  title: 'The surprise reservation mix-up',
  premise: 'Leo plans a romantic hotel surprise, but Luna thinks he booked the suite for someone else and confronts him.',
  hook: 'Why is there another name on our hotel reservation?',
  ending: 'The name belongs to the hotel manager; Leo reveals the room is decorated for Luna and she laughs.',
  duration_seconds: 45,
  format: 'reel',
  scenes: [
    { summary: 'Luna notices a second name on the reservation', seconds: 8 },
    { summary: 'Luna questions Leo in the hotel lobby', seconds: 10 },
    { summary: 'Leo tries to explain while hiding the room key', seconds: 12 },
    { summary: 'The manager reveals the reservation detail', seconds: 7 },
    { summary: 'Luna sees the romantic surprise and laughs', seconds: 8 }
  ],
  characters: ['LUNA', 'LEO'],
  visual_notes: 'Photorealistic close-up shot, warm hotel lighting, smooth camera movement, consistent location and wardrobe, realistic hand motion and hair detail.',
  identity_lock_confirmed: false
};

(() => {
  let result = analyzeCreativeBrief(brief);
  assert.equal(result.ok, true);
  assert.equal(result.code, 'CREATIVE_PREFLIGHT_COMPLETE');
  assert.equal(result.scene_total_seconds, 45);
  assert.equal(result.generation_authorized, false);
  assert.equal(result.performance_prediction, false);
  assert.equal(result.production_readiness, 'BLOCKED_PENDING_IDENTITY_APPROVAL');
  assert.ok(result.scores.hook >= 80);
  assert.ok(result.findings.some(item => item.code === 'IDENTITY_LOCK_NOT_CONFIRMED'));

  result = analyzeCreativeBrief({ ...brief, identity_lock_confirmed: true });
  assert.equal(result.production_readiness, 'EDITORIAL_REVIEW_READY');
  assert.equal(result.generation_authorized, false);

  assert.equal(analyzeCreativeBrief(null).code, 'INVALID_BRIEF');
  assert.equal(analyzeCreativeBrief({ ...brief, unknown: true }).code, 'UNKNOWN_BRIEF_FIELD');
  assert.equal(analyzeCreativeBrief({ ...brief, duration_seconds: '45' }).code, 'INVALID_DURATION_SECONDS');
  assert.equal(analyzeCreativeBrief({ ...brief, scenes: [{ summary: 'only one', seconds: 45 }] }).code, 'SCENE_COUNT_OUT_OF_RANGE');
  assert.equal(analyzeCreativeBrief({ ...brief, scenes: [{ summary: 'a', seconds: 30 }, ...brief.scenes.slice(1)] }).code, 'SCENE_DURATION_MISMATCH');
  assert.equal(analyzeCreativeBrief({ ...brief, scenes: [{ summary: '', seconds: 8 }, ...brief.scenes.slice(1)] }).code, 'INVALID_SCENE_RECORD');
  assert.equal(analyzeCreativeBrief({ ...brief, format: 'story' }).code, 'UNSUPPORTED_FORMAT');
  assert.equal(analyzeCreativeBrief({ ...brief, characters: ['LUNA', 5] }).code, 'INVALID_CHARACTER_LIST');
  assert.equal(analyzeCreativeBrief({ ...brief, identity_lock_confirmed: 'yes' }).code, 'INVALID_IDENTITY_LOCK_FLAG');
  assert.equal(scoreBand(90), 'strong');
  assert.equal(scoreBand(65), 'promising');
  assert.equal(scoreBand(45), 'needs_revision');
  assert.equal(scoreBand(10), 'underdeveloped');

  const browserSource = fs.readFileSync(require.resolve('../diagnostics/creative-preflight.js'), 'utf8');
  const browserWindow = {};
  vm.runInNewContext(browserSource, { window: browserWindow });
  assert.equal(typeof browserWindow.LUNACreativePreflight.analyzeCreativeBrief, 'function',
    'Browser module must expose the same analyzer API');
  assert.equal(browserWindow.LUNACreativePreflight.analyzeCreativeBrief(brief).score,
    analyzeCreativeBrief(brief).score, 'Browser and Node scoring must match');
  const producerHtml = fs.readFileSync(require.resolve('../producer.html'), 'utf8');
  assert.match(producerHtml, /id="creativeIntelligence"/);
  assert.match(producerHtml, /id="runCreativePreflight"/);
  assert.match(producerHtml, /identity_lock_confirmed:false/,
    'Producer must never self-approve character identity');
  assert.match(producerHtml, /پیش‌بینی عملکرد اینستاگرام: انجام نمی‌شود/,
    'Producer must not present the deterministic score as Instagram performance analytics');
  assert.doesNotMatch(producerHtml, /Luna notices an unexpected detail in the reservation/,
    'Missing script scenes must not be silently replaced with invented generic scenes');
  assert.match(producerHtml, /تقسیم زمانی برابر و تخمینی/,
    'Estimated scene timing must be labelled as an estimate');

  console.log('LUNA CREATIVE PREFLIGHT: PASS (valid brief, weighted scores, identity blocker, duration integrity, strict schema, non-authorizing result)');
  console.log('OFFLINE EDITORIAL CHECK ONLY: NO MODEL, NETWORK, INSTAGRAM DATA, STORAGE, OR GENERATION.');
})();
