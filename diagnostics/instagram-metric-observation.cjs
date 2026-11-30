'use strict';

const FIELDS = new Set([
  'source_type', 'source_ref', 'metric_name', 'value', 'unit', 'period',
  'since', 'until', 'retrieved_at', 'api_version', 'availability_status',
  'metric_quality'
]);
const SOURCES = new Set(['META_API', 'OWNER_EXPORT', 'MANUAL_ENTRY', 'MODEL_ESTIMATE']);
const QUALITIES = new Set(['OBSERVED', 'META_ESTIMATED', 'USER_REPORTED', 'MODEL_ESTIMATE']);
const AVAILABILITY = new Set(['AVAILABLE', 'UNAVAILABLE', 'PERMISSION_DENIED', 'NOT_REQUESTED', 'NOT_SUPPORTED']);

function invalid(code) {
  return { ok: false, code };
}
function validDate(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

/**
 * Normalize and validate one metric observation. Confidence is derived from
 * provenance/quality; callers cannot assign an inflated confidence label.
 * Missing values must remain null with an explicit non-AVAILABLE status.
 */
function createMetricObservation(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid('INVALID_METRIC_OBSERVATION');
  if (Object.keys(input).some(key => !FIELDS.has(key))) return invalid('UNKNOWN_METRIC_FIELD');
  for (const key of FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) return invalid('METRIC_FIELD_MISSING_' + key.toUpperCase());
  }
  if (!SOURCES.has(input.source_type) || typeof input.source_ref !== 'string' || !input.source_ref.trim() ||
      typeof input.metric_name !== 'string' || !/^[a-z][a-z0-9_]{1,95}$/.test(input.metric_name) ||
      typeof input.unit !== 'string' || !input.unit.trim() ||
      typeof input.period !== 'string' || !input.period.trim() ||
      !validDate(input.retrieved_at) || !AVAILABILITY.has(input.availability_status) ||
      !QUALITIES.has(input.metric_quality)) return invalid('INVALID_METRIC_METADATA');

  const hasRange = input.since !== null || input.until !== null;
  if (hasRange && (!validDate(input.since) || !validDate(input.until) ||
      Date.parse(input.since) >= Date.parse(input.until))) return invalid('INVALID_METRIC_TIME_RANGE');

  if (input.api_version !== null && (typeof input.api_version !== 'string' || !input.api_version.trim())) {
    return invalid('INVALID_METRIC_API_VERSION');
  }

  if (input.availability_status === 'AVAILABLE') {
    if (!Number.isFinite(input.value) || input.value < 0) return invalid('AVAILABLE_METRIC_REQUIRES_NONNEGATIVE_VALUE');
  } else if (input.value !== null) {
    return invalid('MISSING_METRIC_MUST_REMAIN_NULL');
  }

  const qualityMatchesSource = (
    (input.source_type === 'META_API' && ['OBSERVED', 'META_ESTIMATED'].includes(input.metric_quality)) ||
    (input.source_type === 'OWNER_EXPORT' && ['OBSERVED', 'USER_REPORTED'].includes(input.metric_quality)) ||
    (input.source_type === 'MANUAL_ENTRY' && input.metric_quality === 'USER_REPORTED') ||
    (input.source_type === 'MODEL_ESTIMATE' && input.metric_quality === 'MODEL_ESTIMATE')
  );
  if (!qualityMatchesSource) return invalid('METRIC_QUALITY_SOURCE_MISMATCH');

  let confidence = 'LOW';
  if (input.availability_status === 'AVAILABLE' &&
      input.source_type === 'META_API' && input.metric_quality === 'OBSERVED') confidence = 'HIGH';
  else if (input.availability_status === 'AVAILABLE' &&
      ((input.source_type === 'META_API' && input.metric_quality === 'META_ESTIMATED') ||
       (input.source_type === 'OWNER_EXPORT' && input.metric_quality === 'OBSERVED'))) confidence = 'MEDIUM';

  return {
    ok: true,
    code: 'METRIC_OBSERVATION_VALID',
    observation: Object.freeze({
      ...input,
      source_ref: input.source_ref.trim(),
      metric_name: input.metric_name,
      confidence
    })
  };
}

module.exports = { createMetricObservation };
