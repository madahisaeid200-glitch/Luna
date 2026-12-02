'use strict';

const MIN_SAMPLE = 5;
const ALLOWED_SOURCES = new Set(['META_API', 'OWNER_EXPORT']);
const RULES = Object.freeze({
  three_second_view_rate: {
    direction: 'BELOW_BASELINE',
    experiment: 'HOOK_VARIANT',
    hypothesis: 'A different opening may improve early viewer hold; this comparison alone does not establish why viewers leave.',
    action: 'Create one alternate opening lasting 1–2 seconds. Keep the remaining scenes, duration, audio, and CTA unchanged.',
    metric: 'three_second_view_rate'
  },
  average_watch_time_seconds: {
    direction: 'BELOW_BASELINE',
    experiment: 'PACING_VARIANT',
    hypothesis: 'A small pacing change may improve viewing time; the observed difference is descriptive, not causal.',
    action: 'Test one tighter middle section by removing or shortening a single beat. Keep the opening, total format, audio, and CTA otherwise unchanged.',
    metric: 'average_watch_time_seconds'
  },
  completion_rate: {
    direction: 'BELOW_BASELINE',
    experiment: 'DURATION_VARIANT',
    hypothesis: 'A shorter cut may make completion easier; this is a testable hypothesis, not a diagnosis.',
    action: 'Create one shorter edit of the same story by trimming one non-essential beat. Keep the hook and payoff unchanged.',
    metric: 'completion_rate'
  },
  shares_per_reach: {
    direction: 'ABOVE_BASELINE',
    experiment: 'PRESERVE_SHAREABLE_PREMISE',
    hypothesis: 'This item is above its cohort baseline on shares per reach; the premise may be worth retaining in a controlled follow-up.',
    action: 'Keep the central shareable premise and test only a new opening. Do not infer the reason for sharing.',
    metric: 'shares_per_reach'
  },
  saves_per_reach: {
    direction: 'ABOVE_BASELINE',
    experiment: 'PRESERVE_SAVE_WORTHY_PAYOFF',
    hypothesis: 'This item is above its cohort baseline on saves per reach; preserve its useful or emotionally resonant payoff in a controlled follow-up.',
    action: 'Keep the payoff and test only one alternate opening. Do not infer why viewers saved it.',
    metric: 'saves_per_reach'
  }
});

function invalid(code, details = []) {
  return { ok: false, code, label: 'FACT', details };
}

/**
 * Convert validated, descriptive baseline comparisons into one low-risk
 * experiment proposal. No causal claims, auto-edits, generation, or publishing.
 */
function proposeCreativeExperiment(comparisons) {
  if (!Array.isArray(comparisons)) return invalid('COMPARISONS_ARRAY_REQUIRED');
  if (comparisons.length === 0) return {
    ok: true,
    code: 'NO_EVIDENCE_NO_RECOMMENDATION',
    label: 'RECOMMENDATION',
    recommendation: null,
    reason: 'NO_COMPARISONS_SUPPLIED'
  };

  const seen = new Set();
  for (let index = 0; index < comparisons.length; index++) {
    const item = comparisons[index];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return invalid('INVALID_COMPARISON', [{ index }]);
    }
    const required = [
      'metric_name', 'current_source_ref', 'source_type', 'cohort_key',
      'baseline_sample_size', 'position', 'interpretation'
    ];
    if (required.some(key => !Object.prototype.hasOwnProperty.call(item, key)) ||
        typeof item.metric_name !== 'string' ||
        typeof item.current_source_ref !== 'string' || !item.current_source_ref.trim() ||
        typeof item.cohort_key !== 'string' || !item.cohort_key.trim() ||
        !ALLOWED_SOURCES.has(item.source_type) ||
        !Number.isInteger(item.baseline_sample_size) ||
        item.baseline_sample_size < MIN_SAMPLE ||
        !['ABOVE_BASELINE', 'BELOW_BASELINE', 'AT_BASELINE'].includes(item.position) ||
        item.interpretation !== 'DESCRIPTIVE_ONLY_NO_CAUSAL_INFERENCE') {
      return invalid('INELIGIBLE_OR_MALFORMED_COMPARISON', [{ index }]);
    }
    const key = item.metric_name + '|' + item.current_source_ref;
    if (seen.has(key)) return invalid('DUPLICATE_COMPARISON', [{ index }]);
    seen.add(key);
  }

  const eligible = comparisons
    .map((item, index) => ({ item, index, rule: RULES[item.metric_name] }))
    .filter(entry => entry.rule && entry.item.position === entry.rule.direction);

  if (eligible.length === 0) return {
    ok: true,
    code: 'NO_SUPPORTED_EXPERIMENT',
    label: 'RECOMMENDATION',
    recommendation: null,
    reason: 'NO_ALLOWLISTED_METRIC_SIGNAL',
    ignored_metric_count: comparisons.length
  };

  // One experiment at a time. Fixed priority avoids cherry-picking by magnitude.
  const priority = [
    'three_second_view_rate',
    'completion_rate',
    'average_watch_time_seconds',
    'shares_per_reach',
    'saves_per_reach'
  ];
  eligible.sort((a, b) => priority.indexOf(a.item.metric_name) - priority.indexOf(b.item.metric_name));
  const selected = eligible[0];
  const evidence = selected.item;

  return {
    ok: true,
    code: 'CONTROLLED_EXPERIMENT_PROPOSED',
    label: 'RECOMMENDATION',
    hypothesis_label: 'HYPOTHESIS',
    hypothesis: selected.rule.hypothesis,
    recommendation: Object.freeze({
      experiment_id: 'IG-' + evidence.current_source_ref + '-' + selected.rule.experiment,
      experiment_type: selected.rule.experiment,
      action: selected.rule.action,
      primary_metric: selected.rule.metric,
      evidence: Object.freeze({
        current_source_ref: evidence.current_source_ref,
        metric_name: evidence.metric_name,
        position: evidence.position,
        source_type: evidence.source_type,
        cohort_key: evidence.cohort_key,
        baseline_sample_size: evidence.baseline_sample_size
      }),
      controls: [
        'Change one creative variable only.',
        'Keep LUNA and LEO canonical identity and appearance locked.',
        'Do not bypass human approval, visual-reference approval, or generation budget gates.',
        'Do not auto-generate, edit, or publish content.'
      ],
      confidence: 'LIMITED_DESCRIPTIVE_SIGNAL',
      causal_claim: false,
      requires_human_approval: true
    }),
    deferred_signal_count: eligible.length - 1
  };
}

module.exports = { proposeCreativeExperiment, MIN_SAMPLE };
