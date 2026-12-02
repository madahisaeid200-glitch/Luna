'use strict';

const assert = require('node:assert/strict');
const { createPrivateR2ReferenceResolver } =
  require('../diagnostics/private-r2-reference-resolver.cjs');

(async () => {
  const digest = 'a'.repeat(64);
  const key = 'characters/LUNA/LUNA-CAND-TEST/' + digest + '.png';
  const bytes = new TextEncoder().encode('private image bytes');
  let reads = 0;
  const resolver = createPrivateR2ReferenceResolver({
    async get(locator) {
      reads++;
      assert.equal(locator, key);
      return {
        body: {},
        customMetadata: { sha256: digest },
        async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); }
      };
    }
  });

  const result = await resolver(key);
  assert.deepEqual(result, bytes);
  assert.equal(reads, 1);

  const missingResolver = createPrivateR2ReferenceResolver({ async get() { return null; } });
  assert.equal(await missingResolver(key), null);

  for (const invalid of [
    '../secret.png',
    'https://example.com/image.png',
    'characters/OTHER/LUNA-CAND-TEST/' + digest + '.png',
    'characters/LUNA/../../' + digest + '.png',
    'characters/LUNA/LUNA-CAND-TEST/not-a-digest.png',
    'characters/LUNA/LUNA-CAND-TEST/' + digest + '.jpg',
    'characters/LUNA/LUNA-CAND-TEST/' + digest + '.jpeg',
    'characters/LUNA/LUNA-CAND-TEST/' + digest + '.webp'
  ]) {
    await assert.rejects(() => resolver(invalid), /locator is invalid/);
  }

  const badMetadataResolver = createPrivateR2ReferenceResolver({
    async get() {
      return { body: {}, customMetadata: { sha256: 'b'.repeat(64) }, async arrayBuffer() { return bytes.buffer; } };
    }
  });
  await assert.rejects(() => badMetadataResolver(key), /metadata is missing or inconsistent/);

  assert.throws(() => createPrivateR2ReferenceResolver(null), /private R2 bucket binding/);
  console.log('Private R2 reference resolver: all offline assertions passed.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
