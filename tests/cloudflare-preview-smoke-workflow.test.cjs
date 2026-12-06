const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('Preview smoke resolves only an exact or runtime-equivalent Cloudflare PR deployment', () => {
  const workflow = fs.readFileSync('.github/workflows/luna-pr-quality-gates.yml', 'utf8');
  const job = workflow.split('  preview-worker-auth-smoke:')[1]?.split('\n  production-worker-auth-smoke:')[0] || '';

  assert.ok(job, 'Preview smoke job must exist');
  assert.match(workflow, /^  issues: read$/m, 'Workflow needs read-only issue-comment access');
  assert.match(job, /if: github\.event_name == 'pull_request'/,
    'PR comment discovery must not run for push events');
  assert.match(job, /EXPECTED_HEAD_SHA:.*github\.event\.pull_request\.head\.sha/,
    'Preview discovery must use the exact PR head SHA');
  assert.match(job, /cloudflare-workers-and-pages\[bot\]/,
    'Only the Cloudflare deployment bot comment may be trusted');
  assert.match(job, /cloudflare-bot-data/,
    'Discovery must parse the structured Cloudflare deployment payload');
  assert.match(job, /commit_hash/,
    'Deployment commit must be read from Cloudflare metadata');
  assert.match(job, /compare\//,
    'An older Preview must be compared against the exact PR head');
  assert.match(job, /merge_base_commit/,
    'The deployed Preview commit must be an ancestor of the PR head');
  assert.ok(job.includes('workflows'),
    'Only workflow-only changes may be accepted as runtime-equivalent');
  assert.ok(job.includes('tests'),
    'Test-only changes may be accepted as runtime-equivalent');
  assert.ok(job.includes('|| /^docs\\//.test(file.filename)'),
    'Documentation-only changes may be accepted without treating Worker runtime code as deployed');
  assert.match(job, /orange-firefly-6434/,
    'Only the intended LUNA Worker may be selected');
  assert.match(job, /\.workers\.dev/,
    'Only HTTPS workers.dev Preview URLs may be accepted');
  assert.doesNotMatch(job, /fix-worker-secret-runtime-diagnostics/,
    'The stale fixed Preview URL must never be used as fallback');
  assert.match(job, /mode: 'ping'/,
    'Smoke test must use the no-generation ping route');
  assert.match(job, /401/);
  assert.match(job, /503/);
  assert.match(job, /aiGenerationInvoked: false/);
  assert.match(job, /typeof health\.assetsConfigured, 'boolean'/,
    'Preview health must report private R2 binding presence without requiring storage to be provisioned');
  assert.match(job, /assetsConfigured: health\.assetsConfigured/,
    'Preview smoke output must expose only the R2 binding-presence diagnostic');
});


test('Cloudflare secret audit uses the dedicated names endpoint and fails closed', () => {
  const workflow = fs.readFileSync('.github/workflows/luna-pr-quality-gates.yml', 'utf8');
  const job = workflow.split('  cloudflare-secret-binding-audit:')[1]?.split('\n  [a-z0-9-]+:')[0] || '';

  assert.ok(job, 'Cloudflare secret binding audit job must exist');
  assert.match(job, /\/workers\/scripts\/orange-firefly-6434\/secrets/,
    'Audit must use Cloudflare’s dedicated Worker secrets endpoint');
  assert.doesNotMatch(job, /\/script-settings/,
    'General script settings must not be used as a substitute for the secret list');
  assert.match(job, /Array\.isArray\(data\.result\)/,
    'Audit must parse the secrets endpoint result array');
  assert.match(job, /secret\?\.name/,
    'Audit may extract secret names only');
  assert.match(job, /secretNames\.includes\('LUNA_ACCESS_TOKEN'\)/,
    'Audit must explicitly check the required production access secret');
  assert.match(job, /assert\.ok\(hasLunaSecret/,
    'Missing required secret must fail the audit instead of producing a green job');
  assert.match(job, /secretValuesReadOrLogged: false/,
    'Audit must explicitly confirm secret values were not read or logged');
  assert.doesNotMatch(job, /secret\.text|JSON\.stringify\(data\)/,
    'Audit must never inspect or log returned secret material');
});
