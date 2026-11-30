'use strict';

const { proposeCreativeExperiment } = require('./instagram-creative-experiment.cjs');

const COMPARISON_FIELDS = [
  'metric_name', 'current_source_ref', 'cohort_key', 'unit', 'period',
  'source_type', 'current_value', 'baseline_sample_size', 'minimum_sample_size',
  'baseline_median', 'baseline_median_absolute_deviation', 'absolute_difference',
  'relative_difference_percent', 'position', 'interpretation', 'recommendation'
];

function invalid(code, details = []) {
  return { ok: false, code, label: 'FACT', details };
}

function validComparisonResult(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return false;
  if (Object.keys(result).length !== COMPARISON_FIELDS.length ||
      COMPARISON_FIELDS.some(key => !Object.prototype.hasOwnProperty.call(result, key))) return false;
  return typeof result.metric_name === 'string' &&
    typeof result.current_source_ref === 'string' && !!result.current_source_ref.trim() &&
    typeof result.cohort_key === 'string' && !!result.cohort_key.trim() &&
    typeof result.unit === 'string' && !!result.unit.trim() &&
    typeof result.period === 'string' && !!result.period.trim() &&
    ['META_API', 'OWNER_EXPORT', 'MANUAL_ENTRY', 'MODEL_ESTIMATE'].includes(result.source_type) &&
    Number.isFinite(result.current_value) && result.current_value >= 0 &&
    Number.isInteger(result.baseline_sample_size) && result.baseline_sample_size >= 5 &&
    result.minimum_sample_size === 5 &&
    Number.isFinite(result.baseline_median) && result.baseline_median >= 0 &&
    Number.isFinite(result.baseline_median_absolute_deviation) && result.baseline_median_absolute_deviation >= 0 &&
    Number.isFinite(result.absolute_difference) &&
    (result.relative_difference_percent === null || Number.isFinite(result.relative_difference_percent)) &&
    ['ABOVE_BASELINE', 'BELOW_BASELINE', 'AT_BASELINE'].includes(result.position) &&
    result.interpretation === 'DESCRIPTIVE_ONLY_NO_CAUSAL_INFERENCE' &&
    result.recommendation === null;
}

/**
 * Join performance calculations with an independently validated human review.
 * This is a side-by-side evidence report, not a causal or automated creative diagnosis.
 */
function buildCreativeEvidenceReport(comparisons, annotationResult = null) {
  if (!Array.isArray(comparisons) || comparisons.length === 0) {
    return invalid('NON_EMPTY_COMPARISON_ARRAY_REQUIRED');
  }

  const sourceRefs = new Set();
  const seenMetrics = new Set();
  for (let index = 0; index < comparisons.length; index++) {
    const wrapper = comparisons[index];
    if (!wrapper || wrapper.ok !== true || wrapper.label !== 'CALCULATION' ||
        !validComparisonResult(wrapper.result)) {
      return invalid('INVALID_OR_UNVALIDATED_COMPARISON', [{ index }]);
    }
    const result = wrapper.result;
    sourceRefs.add(result.current_source_ref);
    const key = result.metric_name + '|' + result.current_source_ref;
    if (seenMetrics.has(key)) return invalid('DUPLICATE_METRIC_COMPARISON', [{ index }]);
    seenMetrics.add(key);
  }
  if (sourceRefs.size !== 1) return invalid('COMPARISON_SOURCE_REF_MISMATCH');

  const sourceRef = [...sourceRefs][0];
  let creativeContext = Object.freeze({
    available: false,
    label: 'FACT',
    code: 'HUMAN_ANNOTATION_NOT_SUPPLIED',
    source_ref: sourceRef,
    annotation: null
  });

  if (annotationResult !== null) {
    if (!annotationResult || annotationResult.ok !== true ||
        annotationResult.label !== 'FACT' ||
        !annotationResult.annotation ||
        annotationResult.annotation.annotation_source !== 'HUMAN_REVIEW') {
      return invalid('ANNOTATION_MUST_BE_VALIDATED_HUMAN_REVIEW');
    }
    if (annotationResult.annotation.source_ref !== sourceRef) {
      return invalid('ANNOTATION_SOURCE_REF_MISMATCH');
    }
    creativeContext = Object.freeze({
      available: true,
      label: 'FACT',
      code: 'HUMAN_ANNOTATION_ATTACHED',
      source_ref: sourceRef,
      annotation: annotationResult.annotation
    });
  }

  const experimentEligible = comparisons
    .map(item => item.result)
    .filter(result => result.source_type === 'META_API' || result.source_type === 'OWNER_EXPORT');
  const experiment = experimentEligible.length
    ? proposeCreativeExperiment(experimentEligible)
    : { ok: true, label: 'RECOMMENDATION', recommendation: null, reason: 'NO_ALLOWLISTED_METRIC_SIGNAL' };
  if (!experiment.ok) return invalid('EXPERIMENT_PROPOSER_REJECTED_COMPARISONS', [
    { proposer_code: experiment.code }
  ]);

  const performance = comparisons.map(item => Object.freeze({
    label: 'CALCULATION',
    ...item.result
  }));

  return {
    ok: true,
    code: 'CREATIVE_EVIDENCE_REPORT_BUILT',
    label: 'FACT',
    report: Object.freeze({
      source_ref: sourceRef,
      performance: Object.freeze(performance),
      creative_context: creativeContext,
      experiment: Object.freeze({
        label: experiment.label,
        hypothesis_label: experiment.hypothesis_label || null,
        hypothesis: experiment.hypothesis || null,
        recommendation: experiment.recommendation || null,
        reason: experiment.reason || null,
        deferred_signal_count: experiment.deferred_signal_count || 0
      }),
      interpretation: 'SIDE_BY_SIDE_EVIDENCE_ONLY_NO_CAUSAL_INFERENCE',
      limitations: Object.freeze([
        'Human annotations describe reviewer observations, not automated video inspection.',
        'Performance comparisons are descriptive cohort calculations, not causal explanations.',
        'A creative annotation must not be treated as the reason a metric moved.',
        'Any proposed experiment requires human approval and existing identity and budget gates.'
      ]),
      automatic_changes: false,
      generation_started: false,
      publishing_started: false
    })
  };
}

module.exports = { buildCreativeEvidenceReport };
