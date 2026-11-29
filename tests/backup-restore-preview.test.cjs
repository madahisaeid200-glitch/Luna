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
const document = {
  getElementById(id) { return id === 'downloadFullBackup' ? trigger : null; },
  createElement(tag) {
    const node = {
      tagName: tag,
      children: [],
      style: {},
      setAttribute() {},
      addEventListener() {},
      appendChild(child) { this.children.push(child); },
      textContent: ''
    };
    if (tag === 'input') return input;
    if (tag === 'p') return ++paragraphCount === 2 ? status : node;
    if (tag === 'pre') return preview;
    return node;
  }
};
const context = {
  document,
  window: { crypto: webcrypto, TextEncoder, confirm: () => false },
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
  console.log('BACKUP_RESTORE_NON_DESTRUCTIVE: PASS (preview only; no storage writes or import controls)');
})().catch(error => {
  console.error('BACKUP_RESTORE_PREVIEW_TEST_FAILED:', error);
  process.exitCode = 1;
});
