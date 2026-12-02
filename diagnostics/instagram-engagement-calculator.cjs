'use strict';

const INTERACTION_METRICS = ['likes', 'comments', 'shares', 'saves'];

function invalid(code) { return { ok: false, code, label: 'FACT' }; }
function sameScope(a, b) {
  return a.source_type === b.source_type && a.source_ref === b.source_ref && a.period === b.period &&
    a.since === b.since && a.until === b.until &&
    a.availability_status === 'AVAILABLE' &&
    b.availability_status === 'AVAILABLE';
}

/**
 * Deterministic account-content engagement calculation.
 * Requires all four interaction counts plus reach from the exact same
 * media item and measurement window. No partial sums or imputation.
 */
function calculateEngagementRate(observations) {
  if (!Array.isArray(observations)) return invalid('OBSERVATIONS_ARRAY_REQUIRED');
  const required = ['reach', ...INTERACTION_METRICS];
  const selected = new Map();
  for (const name of required) {
    const matches = observations.filter(item => item && item.metric_name === name);
    if (matches.length !== 1) return invalid(matches.length ? 'DUPLICATE_REQUIRED_METRIC' : 'REQUIRED_METRIC_UNAVAILABLE_' + name.toUpperCase());
    selected.set(name, matches[0]);
  }
  const reach = selected.get('reach');
  if (reach.unit !== 'accounts' || !Number.isFinite(reach.value) || reach.value <= 0) {
    return invalid('REACH_MUST_BE_POSITIVE_ACCOUNT_COUNT');
  }
  for (const name of INTERACTION_METRICS) {
    const item = selected.get(name);
    if (item.unit !== 'interactions' || !Number.isFinite(item.value) || item.value < 0) {
      return invalid('INTERACTION_METRIC_MUST_BE_NONNEGATIVE_COUNT_' + name.toUpperCase());
    }
    if (!sameScope(reach, item)) return invalid('INCOMPARABLE_METRIC_SCOPE_' + name.toUpperCase());
  }
  const totalInteractions = INTERACTION_METRICS.reduce((sum, name) => sum + selected.get(name).value, 0);
  const rate = totalInteractions / reach.value * 100;
  if (!Number.isFinite(rate)) return invalid('ENGAGEMENT_RATE_CALCULATION_FAILED');
  return {
    ok: true,
    code: 'ENGAGEMENT_RATE_CALCULATED',
    result: Object.freeze({
      metric_name: 'engagement_rate_by_reach',
      value: rate,
      unit: 'percent',
      numerator: totalInteractions,
      numerator_definition: 'likes + comments + shares + saves',
      denominator: reach.value,
      denominator_definition: 'accounts reached',
      source_ref: reach.source_ref,
      period: reach.period,
      since: reach.since,
      until: reach.until,
      classification: 'CALCULATION',
      confidence: 'DERIVED_FROM_INPUTS',
      missing_metrics_imputed: false
    })
  };
}

module.exports = { calculateEngagementRate };
