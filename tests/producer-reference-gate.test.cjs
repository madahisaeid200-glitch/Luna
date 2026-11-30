const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('producer.html', 'utf8');
const requiredIds = [
  'autoProduce',
  'generateSceneImage',
  'generateMoreScenes',
  'editSceneImage',
  'generateWanClips',
  'makePreviewVideo',
  'makeVoicedVideo',
  'assembleWanClips',
  'localMp4RenderLink'
];

assert.match(html, /id="characterReferenceGate"/,
  'Producer must visibly disclose the character identity gate');
assert.match(html, /id="characterReferenceGateStatus"/,
  'Producer must expose an accessible gate status');
assert.match(html, /aria-live="polite"/,
  'Gate status must be announced accessibly');
const blockedListStart = html.indexOf('const blockedIds = [');
const blockedListEnd = html.indexOf('];', blockedListStart);
assert.ok(blockedListStart >= 0 && blockedListEnd > blockedListStart,
  'Producer must define an explicit list of gated visual actions');
const blockedList = html.slice(blockedListStart, blockedListEnd);
for (const id of requiredIds) {
  assert.ok(blockedList.includes("'" + id + "'"),
    'Visual generation gate must include ' + id);
}
assert.ok(html.includes('document.getElementById(id)'),
  'Visual generation gate must resolve each listed control');
assert.ok(html.includes("if(control.tagName==='BUTTON') control.disabled=true"),
  'Video/image buttons must be disabled by default');
assert.ok(html.includes("if(control.tagName==='A')"),
  'Local video render links must also be disabled by default');
assert.ok(html.includes("document.addEventListener('click',function(event)"),
  'A capture-phase click guard must be installed');
assert.ok(html.includes("event.target.closest('button,a')"),
  'The capture-phase guard must cover both buttons and local-render links');
assert.ok(html.includes('},true);'),
  'The generation guard must run in capture phase');
assert.ok(html.includes('event.stopImmediatePropagation()'),
  'Blocked generation clicks must not reach existing generation handlers');
assert.ok(html.includes('هیچ درخواست شبکه‌ای یا تولیدی ارسال نشد'),
  'Blocked actions must clearly report that no generation request was sent');

console.log('LUNA Producer reference gate: all static assertions passed.');
console.log('Image/video generation remains locked until exact LUNA and LEO approvals exist.');
