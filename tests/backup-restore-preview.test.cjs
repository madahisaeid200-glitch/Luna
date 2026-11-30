const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { TextEncoder } = require('node:util');

const source = fs.readFileSync('backup-restore-preview.js', 'utf8');
let changeHandler;
const status = { textContent: '', setAttribute() {} };
const preview = { textContent: '', style: {} };
const input = {
  files: [],
  setAttribute() {},
  addEventListener(type, handler) {
    assert.equal(type, 'change');
    changeHandler = handler;
  }
};
const parent = { appendChild(node) { this.panel = node; } };
const trigger = { parentNode: parent };
let paragraphCount = 0;
let compareHandler;
let planHandler;
const document = {
  getElementById(id) { return id === 'downloadFullBackup' ? trigger : null; },
  createElement(tag) {
    const node = {
      tagName: tag,
      children: [],
      style: {},
      setAttribute() {},
      addEventListener(type, handler) { if (tag === 'button' && type === 'click') { if (this.textContent.includes('مقایسه')) compareHandler = handler; else if (this.textContent.includes('پیش‌نمایش اثر')) planHandler = handler; } },
      appendChild(child) { this.children.push(child); },
      textContent: ''
    };
    if (tag === 'input') return input;
    if (tag === 'p') return ++paragraphCount === 2 ? status : node;
    if (tag === 'pre') return preview;
    return node;
  }
};
let imageGetAllCalls = 0;
const imageRows = [{ id: 9, dataUrl: 'LARGE_BASE64_MUST_NOT_BE_READ', meta: {}, createdAt: 'now' }, { id: 12, dataUrl: 'ANOTHER_LARGE_PAYLOAD', meta: {}, createdAt: 'now' }];
const indexedDB = {
  open() {
    const request = { result: null };
    const db = {
      objectStoreNames: { contains: name => name === 'images' },
      close() { this.closed = true; },
      transaction() {
        return {
          objectStore() {
            return {
              getAll() { imageGetAllCalls++; throw new Error('getAll must not be used by the comparison scan'); },
              openCursor() {
                const cursorRequest = {};
                let index = 0;
                const step = () => queueMicrotask(() => {
                  if (index >= imageRows.length) { cursorRequest.result = null; cursorRequest.onsuccess?.(); return; }
                  const row = imageRows[index++];
                  cursorRequest.result = { value: { id: row.id }, continue: step };
                  cursorRequest.onsuccess?.();
                });
                step();
                return cursorRequest;
              }
            };
          }
        };
      }
    };
    request.result = db;
    queueMicrotask(() => request.onsuccess?.());
    return request;
  }
};
const context = {
  document,
  localStorage: { getItem() { return null; } },
  indexedDB,
  window: { crypto: webcrypto, TextEncoder, confirm: () => false, indexedDB },
  crypto: webcrypto,
  TextEncoder,
  Uint8Array,
  Object,
  Array,
  JSON,
  Promise,
  Error,
  console
};
vm.runInNewContext(source, context, { timeout: 3000 });
const api = context.window.LunaBackupPreview;
assert.ok(api, 'Preview validator must be exposed for deterministic regression tests');
assert.equal(typeof changeHandler, 'function', 'File input must have a change handler');

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  }
  return JSON.stringify(value);
}

(async () => {
  const data = {
    characterProfile: {
      lunaName: 'LUNA', lunaLook: 'Natural brunette', lunaPersonality: 'Warm',
      leoName: 'LEO', leoLook: 'Dark hair', leoPersonality: 'Charming', style: 'Photorealistic'
    },
    episodes: [
      { id: 1, en: 'One', fa: 'یک', storyEn: ['A'], storyFa: ['الف'] },
      { id: 1, en: 'Duplicate', fa: 'تکراری', storyEn: ['B'], storyFa: ['ب'] }
    ],
    images: [
      { sourceId: 9, dataUrl: 'data:image/png;base64,aGVsbG8=', meta: { shot: 1 }, createdAt: '2026-11-29T00:00:00.000Z' }
    ]
  };
  const backup = {
    format: 'luna-browser-backup', schemaVersion: 1, app: 'LUNA Studio',
    createdAt: '2026-11-29T00:00:00.000Z', source: { origin: 'https://madahisaeid200-glitch.github.io' },
    counts: { episodes: 2, images: 1 }, data,
    integrity: {
      algorithm: 'SHA-256',
      canonicalization: 'recursive-sorted-object-keys-v1',
      payloadDigest: Buffer.from(await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical(data)))).toString('hex')
    }
  };

  const valid = await api.inspectBackup(backup);
  const currentState = await api.readCurrentState();
  assert.deepEqual(Array.from(currentState.episodes.map(x => x.id)), [1, 2, 3], 'Missing episode storage must use dashboard seed IDs');
  assert.equal(currentState.imageCount, 2);
  assert.deepEqual(Array.from(currentState.imageIds), [9, 12]);
  assert.equal(imageGetAllCalls, 0, 'Current-state comparison must scan IDs without getAll image payload allocation');
  assert.equal(valid.episodes, 2);
  assert.equal(valid.images, 1);
  assert.equal(valid.hasProfile, true);
  assert.deepEqual(Array.from(valid.duplicateEpisodeIds), ['1']);
  assert.ok(valid.imageBytes > 0);

  const comparison = api.compareSnapshot(backup, {
    profile: null,
    episodes: [{ id: 1 }, { id: 3 }, { id: 3 }],
    imageCount: 2,
    imageIds: [9, 12]
  });
  assert.equal(comparison.currentEpisodes, 3);
  assert.equal(comparison.currentImages, 2);
  assert.equal(comparison.profileDiffers, true);
  assert.deepEqual(Array.from(comparison.episodeIdsInBoth), ['1']);
  assert.deepEqual(Array.from(comparison.episodeIdsOnlyInBackup), []);
  assert.deepEqual(Array.from(comparison.episodeIdsOnlyInCurrent), ['3']);
  assert.deepEqual(Array.from(comparison.duplicateCurrentEpisodeIds), ['3']);
  assert.deepEqual(Array.from(comparison.imageSourceIdsInBoth), ['9']);

  const tampered = structuredClone(backup);
  tampered.data.episodes[0].en = 'Tampered';
  await assert.rejects(() => api.inspectBackup(tampered), /SHA-256/);

  const malformed = structuredClone(backup);
  malformed.data.images[0].dataUrl = 'javascript:alert(1)';
  await assert.rejects(() => api.inspectBackup(malformed), /تصویر/);

  const unknownVersion = structuredClone(backup);
  unknownVersion.schemaVersion = 2;
  await assert.rejects(() => api.inspectBackup(unknownVersion), /نسخه/);

  input.files = [{ text: async () => JSON.stringify(backup) }];
  await changeHandler();
  assert.match(status.textContent, /فایل سالم/);
  assert.match(preview.textContent, /هیچ داده‌ای بازیابی یا جایگزین نشده/);
  assert.equal(typeof compareHandler, 'function', 'Comparison button must have a click handler');
  await compareHandler();
  assert.ok(preview.textContent.includes('\n\n'), 'Comparison output must use actual line breaks');
  assert.ok(!preview.textContent.includes('\\n'), 'Comparison output must not show escaped backslash-n text');
  assert.equal(typeof planHandler, 'function', 'Restore impact preview must have a click handler');
  await planHandler();
  assert.match(preview.textContent, /پیش‌نمایش اثر بازیابی/);
  assert.match(preview.textContent, /هیچ داده‌ای حذف، جایگزین یا بازیابی نشده است/);
  assert.ok(!preview.textContent.includes('\\n'), 'Restore plan output must not show escaped backslash-n text');
  const cleanBackup = structuredClone(backup);
  cleanBackup.data.episodes = [cleanBackup.data.episodes[0]];
  cleanBackup.data.images.push({ sourceId: 9, dataUrl: 'data:image/png;base64,YWJj', meta: {}, createdAt: '2026-11-29T00:00:00.000Z' });
  const duplicateEpisodePlan = api.buildReplacePlan(backup, currentState);
  assert.equal(duplicateEpisodePlan.canProceed, false, 'Duplicate imported episode IDs must block the replace plan');
  assert.ok(duplicateEpisodePlan.blockers.some(x => x.includes('شناسه قسمت تکراری')));
  const blockedPlan = api.buildReplacePlan(cleanBackup, currentState);
  assert.equal(blockedPlan.canProceed, false, 'Duplicate imported image source IDs must block the replace plan');
  assert.ok(blockedPlan.blockers.some(x => x.includes('شناسه مبدأ تصویر تکراری')));
  cleanBackup.data.images.pop();
  const safePlan = api.buildReplacePlan(cleanBackup, currentState);
  assert.equal(safePlan.canProceed, true);
  assert.equal(safePlan.mode, 'replace-only');
  assert.equal(safePlan.actions.images, 'replace-all');
  assert.equal(safePlan.imageIdPolicy, 'new-auto-increment-keys');
  assert.ok(safePlan.requirements.includes('durable-restore-journal'));

  let largeFileRead = false;
  input.files = [{
    size: 31 * 1024 * 1024,
    text: async () => { largeFileRead = true; return JSON.stringify(backup); }
  }];
  await changeHandler();
  assert.equal(largeFileRead, false, 'Declining large-file preflight must happen before reading file bytes');
  assert.match(status.textContent, /لغو شد/);

  input.files = [{ text: async () => '{broken json' }];
  await changeHandler();
  assert.match(status.textContent, /ناموفق/);

  console.log('BACKUP_RESTORE_PREVIEW: PASS (schema, SHA-256, malformed payload, duplicate IDs, file preview)');
  console.log('BACKUP_RESTORE_FILE_PREFLIGHT: PASS (large file declined before text allocation)');
  console.log('BACKUP_RESTORE_COMPARE: PASS (profile, episode ID conflicts, duplicate IDs, image source ID overlap)');
  console.log('BACKUP_RESTORE_PLAN: PASS (replace-only impact preview, duplicate source-ID blocker, fresh IndexedDB keys)');
  console.log('BACKUP_RESTORE_NON_DESTRUCTIVE: PASS (preview only; no storage writes or import controls)');
})().catch(error => {
  console.error('BACKUP_RESTORE_PREVIEW_TEST_FAILED:', error);
  process.exitCode = 1;
});
