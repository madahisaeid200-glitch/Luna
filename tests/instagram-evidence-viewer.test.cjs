'use strict';
const assert = require('node:assert/strict');
const { validateEvidenceReport } = require('../diagnostics/instagram-evidence-viewer.cjs');
const row = {
  label:'CALCULATION', metric_name:'three_second_view_rate', current_source_ref:'reel-01', cohort_key:'reels:baseline-v1',
  unit:'percent', period:'lifetime', source_type:'OWNER_EXPORT', current_value:12, baseline_sample_size:5, minimum_sample_size:5,
  baseline_median:15, baseline_median_absolute_deviation:2, absolute_difference:-3, relative_difference_percent:-20,
  position:'BELOW_BASELINE', interpretation:'DESCRIPTIVE_ONLY_NO_CAUSAL_INFERENCE', recommendation:null
};
const valid = { ok:true, report:{
  source_ref:'reel-01', performance:[row],
  creative_context:{available:false,label:'FACT',code:'HUMAN_ANNOTATION_NOT_SUPPLIED',source_ref:'reel-01',annotation:null},
  experiment:{label:'RECOMMENDATION',hypothesis_label:null,hypothesis:null,recommendation:null,reason:'NO_ALLOWLISTED_METRIC_SIGNAL',deferred_signal_count:0},
  interpretation:'SIDE_BY_SIDE_EVIDENCE_ONLY_NO_CAUSAL_INFERENCE', limitations:[],
  automatic_changes:false,generation_started:false,publishing_started:false
}};
assert.equal(validateEvidenceReport(JSON.stringify(valid)).ok,true);
assert.equal(validateEvidenceReport('{bad').code,'INVALID_JSON');
assert.equal(validateEvidenceReport({ok:true,report:{}}).code,'REPORT_CORE_FIELDS_INVALID');
assert.equal(validateEvidenceReport({...valid,report:{...valid.report,generation_started:true}}).code,'SAFETY_FLAGS_INVALID');
assert.equal(validateEvidenceReport({...valid,report:{...valid.report,performance:[{...row,current_source_ref:'other'}]}}).code,'PERFORMANCE_PROVENANCE_INVALID');
assert.equal(validateEvidenceReport({...valid,report:{...valid.report,performance:[row,row]}}).code,'DUPLICATE_METRIC');
assert.equal(validateEvidenceReport({...valid,report:{...valid.report,creative_context:{...valid.report.creative_context,available:true}}}).code,'HUMAN_ANNOTATION_INVALID');
console.log('INSTAGRAM PRODUCER EVIDENCE VIEWER: PASS (strict provenance, read-only flags, invalid input rejection)');
