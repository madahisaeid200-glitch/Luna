'use strict';

const assert = require('node:assert/strict');
const { createMetricObservation } = require('../diagnostics/instagram-metric-observation.cjs');

const base = {
  source_type: 'META_API',
  source_ref: 'ig-media:owned:123',
  metric_name: 'reach',
  value: 1250,
  unit: 'accounts',
  period: 'lifetime',
  since: null,
  until: null,
  retrieved_at: '2026-11-30T12:00:00.000Z',
  api_version: 'v27.0',
  availability_status: 'AVAILABLE',
  metric_quality: 'OBSERVED'
};

(() => {
  let result = createMetricObservation(base);
  assert.equal(result.ok, true);
  assert.equal(result.observation.confidence, 'HIGH');

  result = createMetricObservation({ ...base, source_type: 'META_API', metric_quality: 'META_ESTIMATED' });
  assert.equal(result.observation.confidence, 'MEDIUM');

  result = createMetricObservation({ ...base, source_type: 'OWNER_EXPORT', metric_quality: 'OBSERVED' });
  assert.equal(result.observation.confidence, 'MEDIUM');

  result = createMetricObservation({ ...base, source_type: 'MANUAL_ENTRY', metric_quality: 'USER_REPORTED' });
  assert.equal(result.observation.confidence, 'LOW');

  result = createMetricObservation({ ...base, source_type: 'MODEL_ESTIMATE', metric_quality: 'MODEL_ESTIMATE' });
  assert.equal(result.observation.confidence, 'LOW');

  result = createMetricObservation({
    ...base, value: null, availability_status: 'PERMISSION_DENIED'
  });
  assert.equal(result.ok, true);
  assert.equal(result.observation.value, null);
  assert.equal(result.observation.confidence, 'LOW');

  assert.equal(createMetricObservation({ ...base, value: null }).code, 'AVAILABLE_METRIC_REQUIRES_NONNEGATIVE_VALUE');
  assert.equal(createMetricObservation({ ...base, value: 0, availability_status: 'UNAVAILABLE' }).code, 'MISSING_METRIC_MUST_REMAIN_NULL');
  assert.equal(createMetricObservation({ ...base, value: -1 }).code, 'AVAILABLE_METRIC_REQUIRES_NONNEGATIVE_VALUE');
  assert.equal(createMetricObservation({ ...base, value: '1250' }).code, 'AVAILABLE_METRIC_REQUIRES_NONNEGATIVE_VALUE');
  assert.equal(createMetricObservation({ ...base, source_type: 'MANUAL_ENTRY', metric_quality: 'OBSERVED' }).code, 'METRIC_QUALITY_SOURCE_MISMATCH');
  assert.equal(createMetricObservation({ ...base, confidence: 'HIGH' }).code, 'UNKNOWN_METRIC_FIELD');
  assert.equal(createMetricObservation({ ...base, since: '2026-11-30T13:00:00Z', until: '2026-11-30T12:00:00Z' }).code, 'INVALID_METRIC_TIME_RANGE');
  assert.equal(createMetricObservation({ ...base, metric_name: 'Reach/Views' }).code, 'INVALID_METRIC_METADATA');

  console.log('INSTAGRAM METRIC PROVENANCE: PASS (source-quality matrix, derived confidence, null-vs-zero, strict types, time range, unknown fields)');
  console.log('OFFLINE VALIDATOR ONLY: NO META TOKEN, API REQUEST, ACCOUNT CONNECTION, OR SCRAPING.');
})().catch(error => { console.error(error); process.exitCode = 1; });
