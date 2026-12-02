'use strict';

const assert = require('node:assert/strict');
const { calculateEngagementRate } = require('../diagnostics/instagram-engagement-calculator.cjs');

const scope = { source_ref: 'ig-media:owned:reel-1', period: 'lifetime', since: null, until: null, availability_status: 'AVAILABLE' };
const make = (metric_name, value, unit) => ({ ...scope, metric_name, value, unit });
const valid = [
  make('reach', 1000, 'accounts'),
  make('likes', 120, 'interactions'),
  make('comments', 10, 'interactions'),
  make('shares', 20, 'interactions'),
  make('saves', 30, 'interactions')
];

(() => {
  let result = calculateEngagementRate(valid);
  assert.equal(result.ok, true);
  assert.equal(result.result.value, 18);
  assert.equal(result.result.numerator, 180);
  assert.equal(result.result.classification, 'CALCULATION');
  assert.equal(result.result.missing_metrics_imputed, false);

  assert.equal(calculateEngagementRate(valid.slice(0, 4)).code, 'REQUIRED_METRIC_UNAVAILABLE_SAVES');
  assert.equal(calculateEngagementRate([...valid, valid[1]]).code, 'DUPLICATE_REQUIRED_METRIC');
  assert.equal(calculateEngagementRate([make('reach', 0, 'accounts'), ...valid.slice(1)]).code, 'REACH_MUST_BE_POSITIVE_ACCOUNT_COUNT');
  assert.equal(calculateEngagementRate([valid[0], ...valid.slice(1).map(x => ({ ...x, unit: 'views' }))]).code, 'INTERACTION_METRIC_MUST_BE_NONNEGATIVE_COUNT_LIKES');
  assert.equal(calculateEngagementRate([valid[0], ...valid.slice(1).map((x, i) => i === 0 ? { ...x, source_ref: 'ig-media:owned:other' } : x)]).code, 'INCOMPARABLE_METRIC_SCOPE_LIKES');
  assert.equal(calculateEngagementRate([valid[0], ...valid.slice(1).map((x, i) => i === 0 ? { ...x, period: 'last_7_days' } : x)]).code, 'INCOMPARABLE_METRIC_SCOPE_LIKES');
  assert.equal(calculateEngagementRate([valid[0], ...valid.slice(1).map((x, i) => i === 0 ? { ...x, source_type: 'OWNER_EXPORT' } : x)]).code, 'INCOMPARABLE_METRIC_SCOPE_LIKES');
  assert.equal(calculateEngagementRate([valid[0], ...valid.slice(1).map((x, i) => i === 0 ? { ...x, value: -1 } : x)]).code, 'INTERACTION_METRIC_MUST_BE_NONNEGATIVE_COUNT_LIKES');
  assert.equal(calculateEngagementRate(null).code, 'OBSERVATIONS_ARRAY_REQUIRED');

  const missing = { ...valid[4], value: null, availability_status: 'UNAVAILABLE' };
  assert.equal(calculateEngagementRate([...valid.slice(0, 4), missing]).code, 'INTERACTION_METRIC_MUST_BE_NONNEGATIVE_COUNT_SAVES');

  console.log('INSTAGRAM ENGAGEMENT CALCULATOR: PASS (strict denominator, exact media/window scope, required components, duplicates, zero reach, unavailable data, no imputation)');
  console.log('OFFLINE CALCULATION ONLY: NO META API, ACCOUNT CONNECTION, PERSISTENCE, OR NETWORK REQUEST.');
})();
