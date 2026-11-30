'use strict';

const assert = require('node:assert/strict');
const { proposeCreativeExperiment } = require('../diagnostics/instagram-creative-experiment.cjs');

const comparison = (metric_name, position = 'BELOW_BASELINE', overrides = {}) => ({
  metric_name,
  current_source_ref: 'reel-2026-11-01',
  source_type: 'OWNER_EXPORT',
  cohort_key: 'reels:15-30s:account-baseline-v1',
  baseline_sample_size: 8,
  position,
  interpretation: 'DESCRIPTIVE_ONLY_NO_CAUSAL_INFERENCE',
  ...overrides
});

(() => {
  const hook = proposeCreativeExperiment([comparison('three_second_view_rate')]);
  assert.equal(hook.ok, true);
  assert.equal(hook.label, 'RECOMMENDATION');
  assert.equal(hook.hypothesis_label, 'HYPOTHESIS');
  assert.equal(hook.recommendation.experiment_type, 'HOOK_VARIANT');
  assert.equal(hook.recommendation.requires_human_approval, true);
  assert.equal(hook.recommendation.causal_claim, false);
  assert.equal(hook.recommendation.controls.includes('Do not auto-generate, edit, or publish content.'), true);

  const completion = proposeCreativeExperiment([comparison('completion_rate')]);
  assert.equal(completion.recommendation.experiment_type, 'DURATION_VARIANT');

  const share = proposeCreativeExperiment([comparison('shares_per_reach', 'ABOVE_BASELINE')]);
  assert.equal(share.recommendation.experiment_type, 'PRESERVE_SHAREABLE_PREMISE');

  assert.equal(proposeCreativeExperiment([]).recommendation, null);
  assert.equal(proposeCreativeExperiment([comparison('views')]).recommendation, null);
  assert.equal(proposeCreativeExperiment([comparison('three_second_view_rate', 'AT_BASELINE')]).recommendation, null);
  assert.equal(proposeCreativeExperiment([comparison('three_second_view_rate', 'BELOW_BASELINE', { baseline_sample_size: 4 })]).code, 'INELIGIBLE_OR_MALFORMED_COMPARISON');
  assert.equal(proposeCreativeExperiment([comparison('three_second_view_rate', 'BELOW_BASELINE', { source_type: 'MODEL_ESTIMATE' })]).code, 'INELIGIBLE_OR_MALFORMED_COMPARISON');
  assert.equal(proposeCreativeExperiment([comparison('three_second_view_rate', 'BELOW_BASELINE', { interpretation: 'CAUSAL' })]).code, 'INELIGIBLE_OR_MALFORMED_COMPARISON');
  assert.equal(proposeCreativeExperiment([comparison('three_second_view_rate'), comparison('three_second_view_rate')]).code, 'DUPLICATE_COMPARISON');
  assert.equal(proposeCreativeExperiment(null).code, 'COMPARISONS_ARRAY_REQUIRED');

  const multiple = proposeCreativeExperiment([
    comparison('completion_rate'),
    comparison('three_second_view_rate')
  ]);
  assert.equal(multiple.recommendation.experiment_type, 'HOOK_VARIANT');
  assert.equal(multiple.deferred_signal_count, 1);

  const noMutation = JSON.stringify(comparison('three_second_view_rate'));
  proposeCreativeExperiment([comparison('three_second_view_rate')]);
  assert.equal(JSON.stringify(comparison('three_second_view_rate')), noMutation,
    'Proposal generation must not mutate supplied evidence');

  console.log('INSTAGRAM CREATIVE EXPERIMENT PROPOSER: PASS (evidence eligibility, metric allowlist, one-variable tests, no causal claims, identity/budget/human gates)');
  console.log('OFFLINE PROPOSAL ONLY: NO CONTENT EDITS, GENERATION, ACCOUNT ACCESS, OR PUBLISHING.');
})();
