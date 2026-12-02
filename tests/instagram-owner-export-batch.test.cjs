'use strict';

const assert = require('node:assert/strict');
const { validateOwnerExportBatch, MAX_RECORDS } = require('../diagnostics/instagram-owner-export-batch.cjs');

const record = {
  source_type: 'OWNER_EXPORT',
  source_ref: 'ig-media:owned:media-001',
  metric_name: 'reach',
  value: 1200,
  unit: 'accounts',
  period: 'lifetime',
  since: null,
  until: null,
  retrieved_at: '2026-11-30T11:00:00.000Z',
  api_version: null,
  availability_status: 'AVAILABLE',
  metric_quality: 'OBSERVED'
};
const batch = {
  schema_version: '1.0',
  import_id: 'IGX-20261130-001',
  imported_at: '2026-11-30T12:00:00.000Z',
  timezone: 'Asia/Tehran',
  account_scope: 'OWNER_CONTROLLED_PROFESSIONAL_ACCOUNT',
  owner_attested: true,
  records: [record]
};

(() => {
  let result = validateOwnerExportBatch(batch);
  assert.equal(result.ok, true);
  assert.equal(result.batch.record_count, 1);
  assert.equal(result.batch.observations[0].confidence, 'MEDIUM');
  assert.equal(result.persisted, false);
  assert.equal(result.ownership_verified, false);

  result = validateOwnerExportBatch({ ...batch, records: [
    record,
    { ...record, source_ref: 'ig-media:owned:media-002', metric_name: 'shares', value: 0, unit: 'shares' }
  ] });
  assert.equal(result.ok, true);
  assert.equal(result.batch.record_count, 2);

  result = validateOwnerExportBatch({ ...batch, records: [
    record,
    { ...record, value: null, availability_status: 'UNAVAILABLE', source_ref: 'ig-media:owned:media-002' }
  ] });
  assert.equal(result.ok, true);
  assert.equal(result.batch.unavailable_count, 1);
  assert.equal(result.batch.observations[1].value, null);

  assert.equal(validateOwnerExportBatch(null).code, 'INVALID_IMPORT_BATCH');
  assert.equal(validateOwnerExportBatch({ ...batch, extra: true }).code, 'UNKNOWN_IMPORT_BATCH_FIELD');
  assert.equal(validateOwnerExportBatch({ ...batch, import_id: 'bad' }).code, 'INVALID_IMPORT_ID');
  assert.equal(validateOwnerExportBatch({ ...batch, imported_at: '30 Nov 2026' }).code, 'INVALID_IMPORT_TIMESTAMP');
  assert.equal(validateOwnerExportBatch({ ...batch, timezone: 'Mars/Olympus' }).code, 'INVALID_IMPORT_TIMEZONE');
  assert.equal(validateOwnerExportBatch({ ...batch, owner_attested: false }).code, 'OWNER_ATTESTATION_REQUIRED');
  assert.equal(validateOwnerExportBatch({ ...batch, account_scope: 'PUBLIC_CREATOR' }).code, 'UNSUPPORTED_ACCOUNT_SCOPE');
  assert.equal(validateOwnerExportBatch({ ...batch, records: [] }).code, 'IMPORT_RECORD_COUNT_OUT_OF_RANGE');
  assert.equal(validateOwnerExportBatch({ ...batch, records: [{ ...record, source_type: 'MANUAL_ENTRY', metric_quality: 'USER_REPORTED' }] }).code, 'IMPORT_SOURCE_MUST_BE_OWNER_EXPORT');
  assert.equal(validateOwnerExportBatch({ ...batch, records: [{ ...record, retrieved_at: '2026-11-30T13:00:00.000Z' }] }).code, 'OBSERVATION_AFTER_IMPORT_TIMESTAMP');
  assert.equal(validateOwnerExportBatch({ ...batch, records: [record, record] }).code, 'DUPLICATE_IMPORT_OBSERVATION');
  assert.equal(validateOwnerExportBatch({ ...batch, records: [record, { ...record, unit: 'views' }] }).code, 'CONFLICTING_IMPORT_UNITS');
  assert.equal(validateOwnerExportBatch({ ...batch, records: Array(MAX_RECORDS + 1).fill(record) }).code, 'IMPORT_RECORD_COUNT_OUT_OF_RANGE');

  console.log('INSTAGRAM OWNER EXPORT BATCH: PASS (strict schema, attestation, timezone, timestamps, provenance, null-vs-zero, duplicates, size cap)');
  console.log('VALIDATION ONLY: NO PERSISTENCE, OWNERSHIP PROOF, META API, TOKEN, OR NETWORK REQUEST.');
})();
