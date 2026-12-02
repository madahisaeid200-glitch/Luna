'use strict';

const assert = require('node:assert/strict');
const { validateCreativeAnnotation } = require('../diagnostics/instagram-creative-annotation.cjs');

const fixture = overrides => ({
  source_ref: 'reel-2026-11-30-01',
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
  notes: 'A human reviewer observed the opening and ending.',
  ...overrides
});

(() => {
  const valid = validateCreativeAnnotation(fixture({}));
  assert.equal(valid.ok, true);
  assert.equal(valid.annotation.label, 'FACT');
  assert.equal(valid.annotation.interpretation, 'HUMAN_OBSERVATION_NOT_AUTOMATED_VISUAL_QA');
  assert.equal(valid.annotation.identity_consistency, 'NOT_ASSESSED');
  assert.equal(Object.isFrozen(valid.annotation), true, 'Validated annotation must be immutable');

  assert.equal(validateCreativeAnnotation(null).code, 'ANNOTATION_OBJECT_REQUIRED');
  assert.equal(validateCreativeAnnotation(fixture({ annotation_source: 'MODEL_ESTIMATE' })).code, 'INVALID_ANNOTATION_METADATA');
  assert.equal(validateCreativeAnnotation(fixture({ identity_consistency: 'APPROVED' })).code, 'INVALID_ANNOTATION_IDENTITY_CONSISTENCY');
  assert.equal(validateCreativeAnnotation(fixture({ scene_count: 0 })).code, 'INVALID_ANNOTATION_METADATA');
  assert.equal(validateCreativeAnnotation(fixture({ duration_seconds: 3601 })).code, 'INVALID_ANNOTATION_METADATA');
  assert.equal(validateCreativeAnnotation(fixture({ reviewed_at: 'not-a-date' })).code, 'INVALID_ANNOTATION_METADATA');
  assert.equal(validateCreativeAnnotation(fixture({ notes: 'x'.repeat(501) })).code, 'INVALID_ANNOTATION_METADATA');
  assert.equal(validateCreativeAnnotation({ ...fixture({}), injected: true }).code, 'ANNOTATION_FIELDS_MISMATCH');

  const input = fixture({});
  const before = JSON.stringify(input);
  validateCreativeAnnotation(input);
  assert.equal(JSON.stringify(input), before, 'Validation must not mutate supplied annotation');

  console.log('INSTAGRAM CREATIVE ANNOTATION VALIDATOR: PASS (strict human-only schema, provenance, controlled enums, no identity approval inference)');
})();
