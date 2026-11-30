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


const vm = require('node:vm');

// Execute the actual inline gate in a tiny DOM harness. This proves that even
// if a caller re-enables a control, its click is intercepted before handlers.
const controls = new Map();
for (const id of requiredIds) {
  controls.set(id, {
    id,
    tagName: id === 'localMp4RenderLink' ? 'A' : 'BUTTON',
    disabled: false,
    attributes: {},
    style: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    title: ''
  });
}
const status = { textContent: '' };
let clickHandler = null;
let pageshowHandler = null;
let capturePhase = false;
const documentStub = {
  getElementById(id) { return id === 'characterReferenceGateStatus' ? status : controls.get(id) || null; },
  addEventListener(type, handler, capture) {
    if (type === 'click') { clickHandler = handler; capturePhase = capture; }
  }
};
const windowStub = {
  addEventListener(type, handler) {
    if (type === 'pageshow') pageshowHandler = handler;
  }
};
const gateScript = html.split('<script>').slice(1)
  .map(block => block.split('</script>')[0])
  .find(block => block.includes('// Fail-closed visual-generation gate'));
assert.ok(gateScript, 'Actual fail-closed gate script must be embedded in Producer');
vm.runInNewContext(gateScript, {
  document: documentStub,
  window: windowStub,
  Set
});
assert.equal(typeof clickHandler, 'function', 'Gate must install a click interceptor');
assert.equal(typeof pageshowHandler, 'function', 'Gate must re-lock after page restoration');
assert.equal(capturePhase, true, 'Gate interceptor must run in capture phase');
for (const id of requiredIds) {
  const control = controls.get(id);
  assert.equal(control.attributes['aria-disabled'], 'true', id + ' must be marked unavailable');
  if (control.tagName === 'BUTTON') assert.equal(control.disabled, true, id + ' must be disabled');
  if (control.tagName === 'A') {
    assert.equal(control.style.pointerEvents, 'none');
    assert.equal(control.attributes.tabindex, '-1');
  }
}
let prevented = false;
let stopped = false;
const blockedButton = controls.get('generateSceneImage');
clickHandler({
  target: { closest: () => blockedButton },
  preventDefault() { prevented = true; },
  stopImmediatePropagation() { stopped = true; }
});
assert.equal(prevented, true, 'Blocked click must prevent default action');
assert.equal(stopped, true, 'Blocked click must stop downstream generation handlers');
assert.match(status.textContent, /هیچ درخواست شبکه‌ای یا تولیدی ارسال نشد/);
blockedButton.disabled = false;
pageshowHandler();
assert.equal(blockedButton.disabled, true, 'Page restoration must re-lock a re-enabled generation control');

function extractFunction(name, signature) {
  const match = html.match(new RegExp('function ' + name + signature + '\\s*\\{[\\s\\S]*?\\n\\}'));
  assert.ok(match, 'Missing function: ' + name);
  return new Function(match[0] + '; return ' + name + ';')();
}
const validateLunaImageQa = extractFunction('validateLunaImageQa', '\\(analysis,requireTwo=false\\)');
const cleanVisualQa = [
  'CAST CHECK: PASS',
  'VISIBLE PEOPLE: 2',
  'FACES IN ARTWORK: NO',
  'PHOTOREALISM: 9',
  'HANDS/ANATOMY: 8',
  'VISIBLE DEFECTS: none'
].join('\\n');
assert.equal(validateLunaImageQa(cleanVisualQa, true).pass, true,
  'A complete QA report with no visible defects should pass');
assert.equal(validateLunaImageQa(cleanVisualQa.replace('VISIBLE DEFECTS: none', 'VISIBLE DEFECTS: malformed fingers'), true).pass, false,
  'A reported visual defect must fail QA');
assert.equal(validateLunaImageQa(cleanVisualQa.replace('VISIBLE DEFECTS: none\\n', ''), true).pass, false,
  'Missing defect disclosure must fail QA');

console.log('LUNA Producer reference gate: static and simulated-DOM assertions passed.');
console.log('Image/video generation remains locked until exact LUNA and LEO approvals exist.');
