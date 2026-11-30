'use strict';

const assert = require('node:assert/strict');
const { compareAgainstBaseline } = require('../diagnostics/instagram-baseline-comparator.cjs');
const { validateCreativeAnnotation } = require('../diagnostics/instagram-creative-annotation.cjs');
const { buildCreativeEvidenceReport } = require('../diagnostics/instagram-creative-evidence-report.cjs');

const makeMetric = (metric_name, value, source_ref = 'reel-2026-11-30-01') => ({
  metric_name, value,
  unit: metric_name === 'average_watch_time_seconds' ? 'seconds' : 'percent',
  period: 'lifetime',
  source_type: 'OWNER_EXPORT',
  source_ref,
  cohort_key: 'reels:15-30s:account-baseline-v1'
});
const baseline = metric_name => [2, 3, 4, 5, 6].map((value, i) =>
  makeMetric(metric_name, value, 'baseline-' + metric_name + '-' + i));
const annotation = source_ref => validateCreativeAnnotation({
  source_ref,
  annotation_source: 'HUMAN_REVIEW',
  reviewer_ref: 'reviewer-local-01',
  reviewed_at: '2026-11-30T10:00:00Z',
  duration_seconds: 28,
  scene_count: 6,
  hook_type: 'VISUAL_SURPRISE',
  first_frame_clarity: 'CLEAR',
  premise_clarity: 'PARTLY_CLEAR',
  pacing: 'BALANCED',
  cta_type: 'NONE',
  payoff_type: 'COMEDY',
  identity_consistency: 'NOT_ASSESSED',
  notes: 'Human reviewer observed the opening and ending.'
});

(() => {
  const sourceRef = 'reel-2026-11-30-01';
  const comparisons = [
    compareAgainstBaseline(makeMetric('three_second_view_rate', 1, sourceRef), baseline('three_second_view_rate')),
    compareAgainstBaseline(makeMetric('completion_rate', 7, sourceRef), baseline('completion_rate'))
  ];
  const human = annotation(sourceRef);
  const report = buildCreativeEvidenceReport(comparisons, human);
  assert.equal(report.ok, true);
  assert.equal(report.report.source_ref, sourceRef);
  assert.equal(report.report.performance.length, 2);
  assert.equal(report.report.performance[0].label, 'CALCULATION');
  assert.equal(report.report.creative_context.available, true);
  assert.equal(report.report.creative_context.label, 'FACT');
  assert.equal(report.report.creative_context.annotation.identity_consistency, 'NOT_ASSESSED');
  assert.equal(report.report.experiment.label, 'RECOMMENDATION');
  assert.equal(report.report.experiment.hypothesis_label, 'HYPOTHESIS');
  assert.equal(report.report.experiment.recommendation.experiment_type, 'HOOK_VARIANT');
  assert.equal(report.report.experiment.recommendation.causal_claim, false);
  assert.equal(report.report.interpretation, 'SIDE_BY_SIDE_EVIDENCE_ONLY_NO_CAUSAL_INFERENCE');
  assert.equal(report.report.automatic_changes, false);
  assert.equal(report.report.generation_started, false);
  assert.equal(report.report.publishing_started, false);
  assert.equal(Object.isFrozen(report.report), true);
  assert.equal(Object.isFrozen(report.report.performance), true);

  const withoutAnnotation = buildCreativeEvidenceReport(comparisons);
  assert.equal(withoutAnnotation.ok, true);
  assert.equal(withoutAnnotation.report.creative_context.available, false);
  assert.equal(withoutAnnotation.report.creative_context.code, 'HUMAN_ANNOTATION_NOT_SUPPLIED');

  assert.equal(buildCreativeEvidenceReport([]).code, 'NON_EMPTY_COMPARISON_ARRAY_REQUIRED');
  assert.equal(buildCreativeEvidenceReport([{}]).code, 'INVALID_OR_UNVALIDATED_COMPARISON');
  assert.equal(buildCreativeEvidenceReport([
    comparisons[0],
    compareAgainstBaseline(makeMetric('completion_rate', 7, 'different-reel'), baseline('completion_rate'))
  ]).code, 'COMPARISON_SOURCE_REF_MISMATCH');
  assert.equal(buildCreativeEvidenceReport(comparisons, annotation('different-reel')).code, 'ANNOTATION_SOURCE_REF_MISMATCH');
  assert.equal(buildCreativeEvidenceReport(comparisons, { ok: true, annotation: { annotation_source: 'MODEL_ESTIMATE' } }).code,
    'ANNOTATION_MUST_BE_VALIDATED_HUMAN_REVIEW');
  assert.equal(buildCreativeEvidenceReport([comparisons[0], comparisons[0]]).code, 'DUPLICATE_METRIC_COMPARISON');

  const manualCurrent = { ...makeMetric('three_second_view_rate', 1, sourceRef), source_type: 'MANUAL_ENTRY' };
  const manualBaseline = baseline('three_second_view_rate').map(item => ({ ...item, source_type: 'MANUAL_ENTRY' }));
  const manualComparison = compareAgainstBaseline(manualCurrent, manualBaseline);
  const manualReport = buildCreativeEvidenceReport([manualComparison]);
  assert.equal(manualReport.ok, true);
  assert.equal(manualReport.report.experiment.recommendation, null);
  assert.equal(manualReport.report.experiment.reason, 'NO_ALLOWLISTED_METRIC_SIGNAL');

  const mixedReport = buildCreativeEvidenceReport([comparisons[0], manualComparison]);
  assert.equal(mixedReport.ok, true);
  assert.equal(mixedReport.report.experiment.recommendation.experiment_type, 'HOOK_VARIANT',
    'Manual observations may remain in the report but cannot suppress eligible owner-export evidence');
  assert.equal(mixedReport.report.performance.length, 2);

  console.log('INSTAGRAM CREATIVE EVIDENCE REPORT: PASS (same-item join, human-only annotation, side-by-side labels, no causal claims, one controlled proposal, no auto-actions)');
  console.log('OFFLINE ONLY: NO META API, ACCOUNT CONNECTION, VIDEO COMPUTER VISION, PERSISTENCE, GENERATION, OR PUBLISHING.');
})();
