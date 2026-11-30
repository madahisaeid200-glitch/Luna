const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('producer.html', 'utf8');
const requiredIds = [
  'autoProduce',
  'generateSceneImage',
  'generateMoreScenes',
  'editSceneImage',
  'generateWanClips',
  'makePreviewVideo'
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
assert.match(html, /document\\.getElementById\\(id\\)/,
  'Visual generation gate must resolve each listed control');
assert.match(html, /button\.disabled=true/,
  'Visual generation controls must be disabled by default');
assert.match(html, /document\.addEventListener\('click',[\s\S]*?\},true\)/,
  'A capture-phase guard must block generation clicks before feature handlers');
assert.match(html, /event\.stopImmediatePropagation\(\)/,
  'Blocked generation clicks must not reach existing generation handlers');
assert.match(html, /هیچ درخواست شبکه‌ای یا تولیدی ارسال نشد/,
  'Blocked actions must clearly report that no generation request was sent');

console.log('LUNA Producer reference gate: all static assertions passed.');
console.log('Image/video generation remains locked until exact LUNA and LEO approvals exist.');
