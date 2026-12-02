'use strict';

const assert = require('node:assert/strict');
const { compareAgainstBaseline } = require('../diagnostics/instagram-baseline-comparator.cjs');

const make = (source_ref, value, overrides = {}) => ({
  metric_name: 'engagement_rate_by_reach',
  value,
  unit: 'percent',
  period: 'lifetime',
  source_type: 'OWNER_EXPORT',
  source_ref,
  cohort_key: 'reels:15-30s:account-baseline-v1',
  ...overrides
});
const baseline = [2, 3, 4, 5, 6].map((value, i) => make('baseline-' + i, value));

(() => {
  const result = compareAgainstBaseline(make('current', 8), baseline);
  assert.equal(result.ok, true);
  assert.equal(result.result.baseline_sample_size, 5);
  assert.equal(result.result.baseline_median, 4);
  assert.equal(result.result.baseline_median_absolute_deviation, 1);
  assert.equal(result.result.absolute_difference, 4);
  assert.equal(result.result.relative_difference_percent, 100);
  assert.equal(result.result.position, 'ABOVE_BASELINE');
  assert.equal(result.result.recommendation, null);

  assert.equal(compareAgainstBaseline(make('current', 4), baseline.slice(0, 4)).code, 'BASELINE_SAMPLE_TOO_SMALL');
  assert.equal(compareAgainstBaseline(make('current', 4), null).code, 'BASELINE_ARRAY_REQUIRED');
  assert.equal(compareAgainstBaseline(make('current', 4), [...baseline, baseline[0]]).code, 'DUPLICATE_OR_CURRENT_ITEM_IN_BASELINE');
  assert.equal(compareAgainstBaseline(make('baseline-0', 4), baseline).code, 'DUPLICATE_OR_CURRENT_ITEM_IN_BASELINE');
  assert.equal(compareAgainstBaseline(make('current', 4), baseline.map((x, i) => i === 0 ? { ...x, unit: 'accounts' } : x)).code, 'INCOMPARABLE_BASELINE_UNIT');
  assert.equal(compareAgainstBaseline(make('current', 4), baseline.map((x, i) => i === 0 ? { ...x, cohort_key: 'other-cohort' } : x)).code, 'INCOMPARABLE_BASELINE_COHORT_KEY');
  assert.equal(compareAgainstBaseline(make('current', 4), baseline.map((x, i) => i === 0 ? { ...x, source_type: 'META_API' } : x)).code, 'INCOMPARABLE_BASELINE_SOURCE_TYPE');
  assert.equal(compareAgainstBaseline(make('current', 4), baseline.map((x, i) => i === 0 ? { ...x, period: 'last_7_days' } : x)).code, 'INCOMPARABLE_BASELINE_PERIOD');
  assert.equal(compareAgainstBaseline(make('current', 4), baseline.map((x, i) => i === 0 ? { ...x, metric_name: 'views' } : x)).code, 'INCOMPARABLE_BASELINE_METRIC_NAME');
  assert.equal(compareAgainstBaseline(make('current', 4), baseline.map((x, i) => i === 0 ? { ...x, value: -1 } : x)).code, 'INVALID_BASELINE_METRIC_RECORD');
  assert.equal(compareAgainstBaseline(make('current', 4), baseline.map((x, i) => i === 0 ? { ...x, unexpected: true } : x)).code, 'INVALID_BASELINE_METRIC_RECORD');

  const zero = baseline.map((x, i) => ({ ...x, value: 0 }));
  const zeroResult = compareAgainstBaseline(make('zero-current', 1), zero);
  assert.equal(zeroResult.ok, true);
  assert.equal(zeroResult.result.relative_difference_percent, null);
  assert.equal(zeroResult.result.position, 'ABOVE_BASELINE');

  const equalResult = compareAgainstBaseline(make('equal-current', 4), baseline);
  assert.equal(equalResult.ok, true);
  assert.equal(equalResult.result.position, 'AT_BASELINE');
  assert.equal(equalResult.result.relative_difference_percent, 0);

  console.log('INSTAGRAM BASELINE COMPARATOR: PASS (minimum cohort, exact comparability, duplicate rejection, median/MAD, zero-baseline handling, no recommendations)');
  console.log('OFFLINE DESCRIPTIVE CALCULATION ONLY: NO META API, ACCOUNT CONNECTION, PERSISTENCE, OR NETWORK REQUEST.');
})();
