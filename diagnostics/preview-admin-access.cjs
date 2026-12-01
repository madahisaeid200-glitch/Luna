'use strict';

/**
 * Resolve a Preview administrator from Cloudflare's platform-authenticated
 * ctx.access object. The caller MUST pass ctx.access from the same Worker
 * invocation; never construct this object from request headers or body data.
 *
 * This helper does not authenticate JWTs itself and is not a substitute for
 * enabling a Cloudflare Access application in front of the Preview Worker.
 */
async function resolvePreviewAdminIdentity(accessContext, allowedEmails) {
  if (!accessContext || typeof accessContext.getIdentity !== 'function') {
    return { ok: false, code: 'CLOUDFLARE_ACCESS_CONTEXT_REQUIRED' };
  }
  const validEmail = value => typeof value === 'string' && value.length <= 254 &&
    /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value.trim());
  if (!Array.isArray(allowedEmails) || allowedEmails.length === 0 ||
      allowedEmails.some(value => !validEmail(value))) {
    return { ok: false, code: 'PREVIEW_ADMIN_ALLOWLIST_NOT_CONFIGURED' };
  }

  let identity;
  try {
    identity = await accessContext.getIdentity();
  } catch {
    return { ok: false, code: 'CLOUDFLARE_ACCESS_IDENTITY_UNAVAILABLE' };
  }

  if (!identity || typeof identity !== 'object' || Array.isArray(identity) ||
      !validEmail(identity.email)) {
    return { ok: false, code: 'CLOUDFLARE_ACCESS_IDENTITY_INVALID' };
  }

  const email = identity.email.trim().toLowerCase();
  const allowlist = new Set(allowedEmails.map(value => value.trim().toLowerCase()));
  if (!allowlist.has(email)) {
    return { ok: false, code: 'PREVIEW_ADMIN_NOT_ALLOWLISTED' };
  }

  return {
    ok: true,
    code: 'PREVIEW_ADMIN_IDENTITY_VERIFIED_BY_CLOUDFLARE_ACCESS',
    principal: Object.freeze({ actor: email, authentication: 'cloudflare-access' })
  };
}

module.exports = { resolvePreviewAdminIdentity };
