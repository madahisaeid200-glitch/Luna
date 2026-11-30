'use strict';

const { createMetricObservation } = require('./instagram-metric-observation.cjs');

const BATCH_FIELDS = new Set([
  'schema_version', 'import_id', 'imported_at', 'timezone',
  'account_scope', 'owner_attested', 'records'
]);
const MAX_RECORDS = 500;

function invalid(code, details = []) {
  return { ok: false, code, details };
}
function isDate(value) {
  return typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value));
}

/**
 * Validate one owner-attested JSON export batch. This is a pure, offline
 * validator: it does not parse CSV, persist data, prove account ownership,
 * or connect to Meta. Duplicate detection is scoped to this batch only.
 */
function validateOwnerExportBatch(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid('INVALID_IMPORT_BATCH');
  if (Object.keys(input).some(key => !BATCH_FIELDS.has(key))) return invalid('UNKNOWN_IMPORT_BATCH_FIELD');
  for (const key of BATCH_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) return invalid('IMPORT_BATCH_FIELD_MISSING_' + key.toUpperCase());
  }
  if (input.schema_version !== '1.0') return invalid('UNSUPPORTED_IMPORT_SCHEMA_VERSION');
  if (typeof input.import_id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{7,95}$/.test(input.import_id)) {
    return invalid('INVALID_IMPORT_ID');
  }
  if (!isDate(input.imported_at)) return invalid('INVALID_IMPORT_TIMESTAMP');
  if (typeof input.timezone !== 'string' || !input.timezone.trim()) return invalid('INVALID_IMPORT_TIMEZONE');
  try { new Intl.DateTimeFormat('en-US', { timeZone: input.timezone }).format(new Date(input.imported_at)); }
  catch (error) { return invalid('INVALID_IMPORT_TIMEZONE'); }
  if (input.account_scope !== 'OWNER_CONTROLLED_PROFESSIONAL_ACCOUNT') return invalid('UNSUPPORTED_ACCOUNT_SCOPE');
  if (input.owner_attested !== true) return invalid('OWNER_ATTESTATION_REQUIRED');
  if (!Array.isArray(input.records) || input.records.length < 1 || input.records.length > MAX_RECORDS) {
    return invalid('IMPORT_RECORD_COUNT_OUT_OF_RANGE');
  }

  const seen = new Map();
  const observations = [];
  let unavailableCount = 0;
  for (let index = 0; index < input.records.length; index++) {
    const validated = createMetricObservation(input.records[index]);
    if (!validated.ok) return invalid('INVALID_IMPORT_RECORD', [{ index, code: validated.code }]);
    const observation = validated.observation;
    if (observation.source_type !== 'OWNER_EXPORT') {
      return invalid('IMPORT_SOURCE_MUST_BE_OWNER_EXPORT', [{ index }]);
    }
    if (Date.parse(observation.retrieved_at) > Date.parse(input.imported_at)) {
      return invalid('OBSERVATION_AFTER_IMPORT_TIMESTAMP', [{ index }]);
    }
    const identity = JSON.stringify([
      observation.source_ref, observation.metric_name, observation.period,
      observation.since, observation.until
    ]);
    if (seen.has(identity)) {
      const previous = seen.get(identity);
      return invalid(previous.unit === observation.unit ? 'DUPLICATE_IMPORT_OBSERVATION' : 'CONFLICTING_IMPORT_UNITS', [
        { first_index: previous.index, duplicate_index: index }
      ]);
    }
    seen.set(identity, { index, unit: observation.unit });
    if (observation.availability_status !== 'AVAILABLE') unavailableCount++;
    observations.push(observation);
  }

  return {
    ok: true,
    code: 'OWNER_EXPORT_BATCH_VALID',
    batch: Object.freeze({
      schema_version: input.schema_version,
      import_id: input.import_id,
      imported_at: input.imported_at,
      timezone: input.timezone,
      account_scope: input.account_scope,
      record_count: observations.length,
      unavailable_count: unavailableCount,
      observations: Object.freeze(observations.slice())
    }),
    persisted: false,
    ownership_verified: false,
    meta_api_connected: false
  };
}

module.exports = { validateOwnerExportBatch, MAX_RECORDS };
