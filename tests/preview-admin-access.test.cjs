'use strict';

const assert = require('node:assert/strict');
const { resolvePreviewAdminIdentity } = require('../diagnostics/preview-admin-access.cjs');

(async () => {
  let result = await resolvePreviewAdminIdentity(undefined, ['owner@example.com']);
  assert.equal(result.ok, false);
  assert.equal(result.code, 'CLOUDFLARE_ACCESS_CONTEXT_REQUIRED');

  result = await resolvePreviewAdminIdentity({
    getIdentity: async () => ({ email: 'owner@example.com' })
  }, []);
  assert.equal(result.code, 'PREVIEW_ADMIN_ALLOWLIST_NOT_CONFIGURED');

  result = await resolvePreviewAdminIdentity({
    getIdentity: async () => ({ email: 'attacker@example.com' })
  }, ['owner@example.com']);
  assert.equal(result.code, 'PREVIEW_ADMIN_NOT_ALLOWLISTED');

  result = await resolvePreviewAdminIdentity({
    getIdentity: async () => ({ email: '  OWNER@EXAMPLE.COM ' })
  }, ['owner@example.com']);
  assert.equal(result.ok, true);
  assert.equal(result.principal.actor, 'owner@example.com');
  assert.equal(result.principal.authentication, 'cloudflare-access');
  assert.equal(Object.isFrozen(result.principal), true);

  result = await resolvePreviewAdminIdentity({
    getIdentity: async () => ({ email: '   ' })
  }, ['owner@example.com']);
  assert.equal(result.code, 'CLOUDFLARE_ACCESS_IDENTITY_INVALID');

  result = await resolvePreviewAdminIdentity({
    getIdentity: async () => { throw new Error('identity unavailable'); }
  }, ['owner@example.com']);
  assert.equal(result.code, 'CLOUDFLARE_ACCESS_IDENTITY_UNAVAILABLE');

  result = await resolvePreviewAdminIdentity({
    getIdentity: async () => ({ email: 'owner@example.com' })
  }, ['owner@example.com', 42]);
  assert.equal(result.code, 'PREVIEW_ADMIN_ALLOWLIST_NOT_CONFIGURED');

  result = await resolvePreviewAdminIdentity({
    getIdentity: async () => ({ email: 'owner@example.com' })
  }, ['not-an-email']);
  assert.equal(result.code, 'PREVIEW_ADMIN_ALLOWLIST_NOT_CONFIGURED');

  result = await resolvePreviewAdminIdentity({
    getIdentity: async () => ({ email: 'owner@example.com' + String.fromCharCode(10) + 'attacker' })
  }, ['owner@example.com']);
  assert.equal(result.code, 'CLOUDFLARE_ACCESS_IDENTITY_INVALID');

  console.log('PREVIEW ADMIN ACCESS IDENTITY: PASS (missing context, missing allowlist, unauthorized identity, normalized allowlist match, malformed identity, platform lookup failure)');
  console.log('UNIT TEST ONLY: ctx.access is mocked; no Cloudflare Access application or Worker configuration was changed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
