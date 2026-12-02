'use strict';

const REQUIRED_FIELDS = [
  'metric_name', 'value', 'unit', 'period', 'source_type', 'source_ref', 'cohort_key'
];
const MIN_BASELINE_SAMPLE = 5;
const MAX_BASELINE_SAMPLE = 100;
const SOURCES = new Set(['META_API', 'OWNER_EXPORT', 'MANUAL_ENTRY', 'MODEL_ESTIMATE']);

function invalid(code, details = []) {
  return { ok: false, code, label: 'FACT', details };
}
function validRecord(record) {
  return record && typeof record === 'object' && !Array.isArray(record) &&
    Object.keys(record).length === REQUIRED_FIELDS.length &&
    REQUIRED_FIELDS.every(key => Object.prototype.hasOwnProperty.call(record, key)) &&
    typeof record.metric_name === 'string' && /^[a-z][a-z0-9_]{1,95}$/.test(record.metric_name) &&
    Number.isFinite(record.value) && record.value >= 0 &&
    typeof record.unit === 'string' && !!record.unit.trim() &&
    typeof record.period === 'string' && !!record.period.trim() &&
    SOURCES.has(record.source_type) &&
    typeof record.source_ref === 'string' && !!record.source_ref.trim() &&
    typeof record.cohort_key === 'string' && !!record.cohort_key.trim();
}
function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Compare one content item to a pre-defined, like-for-like account cohort.
 * This describes a distribution; it does not infer causation or recommend
 * a creative change. Caller must define cohort_key consistently.
 */
function compareAgainstBaseline(current, baseline) {
  if (!validRecord(current)) return invalid('INVALID_CURRENT_METRIC_RECORD');
  if (!Array.isArray(baseline)) return invalid('BASELINE_ARRAY_REQUIRED');
  if (baseline.length < MIN_BASELINE_SAMPLE) return invalid('BASELINE_SAMPLE_TOO_SMALL', [
    { minimum: MIN_BASELINE_SAMPLE, actual: baseline.length }
  ]);
  if (baseline.length > MAX_BASELINE_SAMPLE) return invalid('BASELINE_SAMPLE_TOO_LARGE', [
    { maximum: MAX_BASELINE_SAMPLE, actual: baseline.length }
  ]);

  const seen = new Set([current.source_ref]);
  for (let index = 0; index < baseline.length; index++) {
    const item = baseline[index];
    if (!validRecord(item)) return invalid('INVALID_BASELINE_METRIC_RECORD', [{ index }]);
    if (seen.has(item.source_ref)) return invalid('DUPLICATE_OR_CURRENT_ITEM_IN_BASELINE', [{ index }]);
    seen.add(item.source_ref);
    for (const key of ['metric_name', 'unit', 'period', 'source_type', 'cohort_key']) {
      if (item[key] !== current[key]) {
        return invalid('INCOMPARABLE_BASELINE_' + key.toUpperCase(), [{ index }]);
      }
    }
  }

  const values = baseline.map(item => item.value);
  const baselineMedian = median(values);
  const baselineMad = median(values.map(value => Math.abs(value - baselineMedian)));
  const absoluteDifference = current.value - baselineMedian;
  const relativeDifferencePercent = baselineMedian > 0
    ? absoluteDifference / baselineMedian * 100
    : null;

  let position = 'AT_BASELINE';
  if (absoluteDifference > 0) position = 'ABOVE_BASELINE';
  else if (absoluteDifference < 0) position = 'BELOW_BASELINE';

  return {
    ok: true,
    code: 'BASELINE_COMPARISON_CALCULATED',
    label: 'CALCULATION',
    result: Object.freeze({
      metric_name: current.metric_name,
      current_source_ref: current.source_ref,
      cohort_key: current.cohort_key,
      unit: current.unit,
      period: current.period,
      source_type: current.source_type,
      current_value: current.value,
      baseline_sample_size: values.length,
      minimum_sample_size: MIN_BASELINE_SAMPLE,
      baseline_median: baselineMedian,
      baseline_median_absolute_deviation: baselineMad,
      absolute_difference: absoluteDifference,
      relative_difference_percent: relativeDifferencePercent,
      position,
      interpretation: 'DESCRIPTIVE_ONLY_NO_CAUSAL_INFERENCE',
      recommendation: null
    })
  };
}

module.exports = { compareAgainstBaseline, MIN_BASELINE_SAMPLE, MAX_BASELINE_SAMPLE };
