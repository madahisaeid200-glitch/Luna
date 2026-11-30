'use strict';

(function(root) {
  const METRIC_FIELDS = ['metric_name','current_source_ref','cohort_key','unit','period','source_type','current_value','baseline_sample_size','minimum_sample_size','baseline_median','baseline_median_absolute_deviation','absolute_difference','relative_difference_percent','position','interpretation','recommendation'];
  const SOURCES = ['META_API','OWNER_EXPORT','MANUAL_ENTRY','MODEL_ESTIMATE'];
  function validateEvidenceReport(input) {
    let value = input;
    if (typeof value === 'string') {
      try { value = JSON.parse(value); } catch (_) { return { ok:false, code:'INVALID_JSON' }; }
    }
    if (!value || value.ok !== true || !value.report || typeof value.report !== 'object') return { ok:false, code:'REPORT_WRAPPER_INVALID' };
    const r = value.report;
    if (typeof r.source_ref !== 'string' || !r.source_ref.trim() || !Array.isArray(r.performance) || !r.performance.length) return { ok:false, code:'REPORT_CORE_FIELDS_INVALID' };
    const seen = new Set();
    for (const row of r.performance) {
      if (!row || row.label !== 'CALCULATION' || METRIC_FIELDS.some(k => !Object.prototype.hasOwnProperty.call(row,k))) return { ok:false, code:'PERFORMANCE_ROW_INVALID' };
      if (row.current_source_ref !== r.source_ref || !SOURCES.includes(row.source_type) || typeof row.metric_name !== 'string' || !row.metric_name || typeof row.unit !== 'string' || !row.unit || typeof row.period !== 'string' || !row.period || typeof row.cohort_key !== 'string' || !row.cohort_key) return { ok:false, code:'PERFORMANCE_PROVENANCE_INVALID' };
      if (!Number.isFinite(row.current_value) || row.current_value < 0 || !Number.isInteger(row.baseline_sample_size) || row.baseline_sample_size < 5 || row.minimum_sample_size !== 5 || !Number.isFinite(row.baseline_median) || row.baseline_median < 0 || !Number.isFinite(row.baseline_median_absolute_deviation) || row.baseline_median_absolute_deviation < 0 || !Number.isFinite(row.absolute_difference) || !(row.relative_difference_percent === null || Number.isFinite(row.relative_difference_percent)) || !['ABOVE_BASELINE','BELOW_BASELINE','AT_BASELINE'].includes(row.position) || row.interpretation !== 'DESCRIPTIVE_ONLY_NO_CAUSAL_INFERENCE' || row.recommendation !== null) return { ok:false, code:'PERFORMANCE_CALCULATION_INVALID' };
      const key = row.metric_name + '|' + row.current_source_ref;
      if (seen.has(key)) return { ok:false, code:'DUPLICATE_METRIC' };
      seen.add(key);
    }
    const c = r.creative_context;
    if (!c || c.label !== 'FACT' || c.source_ref !== r.source_ref || typeof c.available !== 'boolean') return { ok:false, code:'CREATIVE_CONTEXT_INVALID' };
    if (c.available && (!c.annotation || c.annotation.annotation_source !== 'HUMAN_REVIEW' || c.annotation.source_ref !== r.source_ref)) return { ok:false, code:'HUMAN_ANNOTATION_INVALID' };
    if (!c.available && c.annotation !== null) return { ok:false, code:'UNAVAILABLE_ANNOTATION_MUST_BE_NULL' };
    const e = r.experiment;
    if (!e || !['RECOMMENDATION'].includes(e.label) || !(e.recommendation === null || (typeof e.recommendation === 'object' && e.recommendation.causal_claim === false))) return { ok:false, code:'EXPERIMENT_RECOMMENDATION_INVALID' };
    if (r.interpretation !== 'SIDE_BY_SIDE_EVIDENCE_ONLY_NO_CAUSAL_INFERENCE' || r.automatic_changes !== false || r.generation_started !== false || r.publishing_started !== false) return { ok:false, code:'SAFETY_FLAGS_INVALID' };
    return { ok:true, report:r };
  }
  function renderReport(report, target) {
    const lines = [];
    lines.push('محتوای مورد بررسی: ' + report.source_ref);
    lines.push('تفسیر: مقایسه توصیفی؛ بدون استنباط علت و معلولی');
    lines.push('');
    lines.push('شاخص‌های عملکرد (محاسبه‌شده):');
    for (const m of report.performance) {
      const rel = m.relative_difference_percent === null ? 'نامشخص (میانه مبنا صفر است)' : m.relative_difference_percent.toFixed(1) + '%';
      lines.push('• ' + m.metric_name + ': مقدار فعلی ' + m.current_value + ' ' + m.unit + '؛ میانه مبنا ' + m.baseline_median + '؛ نمونه مبنا ' + m.baseline_sample_size + '؛ اختلاف نسبی ' + rel + '؛ ' + m.position);
      lines.push('  منبع: ' + m.source_type + '؛ دوره: ' + m.period + '؛ گروه مقایسه: ' + m.cohort_key);
    }
    lines.push('');
    lines.push('زمینه خلاقه:');
    if (!report.creative_context.available) lines.push('• یادداشت انسانی معتبر برای این محتوا ارائه نشده است.');
    else {
      const a = report.creative_context.annotation;
      lines.push('• برچسب: مشاهده انسانی؛ نوع قلاب: ' + a.hook_type + '؛ وضوح فریم اول: ' + a.first_frame_clarity + '؛ ریتم: ' + a.pacing + '؛ نوع پایان: ' + a.payoff_type);
      lines.push('• سازگاری هویت: ' + a.identity_consistency + '؛ این یادداشت ارزیابی خودکار تصویر/ویدئو نیست.');
      if (a.notes) lines.push('• یادداشت بازبین: ' + a.notes);
    }
    lines.push('');
    lines.push('آزمایش پیشنهادی:');
    const rec = report.experiment.recommendation;
    if (!rec) lines.push('• پیشنهاد آزمایش معتبری از این داده‌ها تولید نشده است.');
    else lines.push('• ' + (rec.experiment_type || 'آزمایش کنترل‌شده') + ' — ' + (rec.recommendation || rec.hypothesis || 'پیشنهاد نیازمند بررسی انسانی است.'));
    lines.push('');
    lines.push('محدودیت‌ها: هیچ رابطه علّی استنباط نشده؛ یادداشت خلاقه فقط مشاهده انسانی است؛ هیچ تغییری اعمال، محتوایی تولید یا چیزی منتشر نشده است.');
    target.textContent = lines.join('\n');
  }
  function init() {
    const input = root.document && root.document.getElementById('instagramEvidenceJson');
    const button = root.document && root.document.getElementById('loadInstagramEvidence');
    const output = root.document && root.document.getElementById('instagramEvidenceResult');
    if (!input || !button || !output) return;
    button.addEventListener('click', function() {
      const result = validateEvidenceReport(input.value);
      if (!result.ok) { output.textContent = 'گزارش بارگذاری نشد: ' + result.code + '. فقط JSON گزارش معتبر تحلیل LUNA را وارد کن.'; return; }
      renderReport(result.report, output);
    });
    if (root.document.getElementById('clearInstagramEvidence')) root.document.getElementById('clearInstagramEvidence').addEventListener('click', function() { input.value=''; output.textContent='گزارشی بارگذاری نشده است. هیچ داده‌ای ذخیره نمی‌شود.'; });
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { validateEvidenceReport, renderReport };
  if (root.document && root.document.addEventListener) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', init, { once:true });
    else init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
