'use strict';

const ENUMS = Object.freeze({
  hook_type: new Set(['QUESTION', 'VISUAL_SURPRISE', 'DIALOGUE', 'ACTION', 'TEXT_CARD', 'OTHER']),
  first_frame_clarity: new Set(['CLEAR', 'PARTLY_CLEAR', 'UNCLEAR', 'NOT_ASSESSED']),
  premise_clarity: new Set(['CLEAR', 'PARTLY_CLEAR', 'UNCLEAR', 'NOT_ASSESSED']),
  pacing: new Set(['SLOW', 'BALANCED', 'FAST', 'INCONSISTENT', 'NOT_ASSESSED']),
  cta_type: new Set(['FOLLOW', 'COMMENT', 'SHARE', 'SAVE', 'VISIT_PROFILE', 'NONE', 'OTHER', 'NOT_ASSESSED']),
  payoff_type: new Set(['COMEDY', 'REVEAL', 'EMOTIONAL', 'INFORMATIONAL', 'CLIFFHANGER', 'NONE', 'NOT_ASSESSED']),
  identity_consistency: new Set(['PASS', 'FLAG', 'NOT_ASSESSED'])
});
const REQUIRED = [
  'source_ref', 'annotation_source', 'reviewer_ref', 'reviewed_at',
  'duration_seconds', 'scene_count', 'hook_type', 'first_frame_clarity',
  'premise_clarity', 'pacing', 'cta_type', 'payoff_type',
  'identity_consistency', 'notes'
];

function invalid(code, details = []) {
  return { ok: false, code, label: 'FACT', details };
}

/**
 * Validate explicit human creative annotations for one published item.
 * This is not computer vision, an Instagram integration, or identity approval.
 */
function validateCreativeAnnotation(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid('ANNOTATION_OBJECT_REQUIRED');
  const keys = Object.keys(input);
  if (keys.length !== REQUIRED.length || REQUIRED.some(key => !Object.prototype.hasOwnProperty.call(input, key))) {
    return invalid('ANNOTATION_FIELDS_MISMATCH');
  }
  if (keys.some(key => !REQUIRED.includes(key))) return invalid('UNKNOWN_ANNOTATION_FIELD');
  if (typeof input.source_ref !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/.test(input.source_ref) ||
      input.annotation_source !== 'HUMAN_REVIEW' ||
      typeof input.reviewer_ref !== 'string' || !/^[A-Za-z0-9._:-]{3,80}$/.test(input.reviewer_ref) ||
      typeof input.reviewed_at !== 'string' || !Number.isFinite(Date.parse(input.reviewed_at)) ||
      !Number.isInteger(input.duration_seconds) || input.duration_seconds < 1 || input.duration_seconds > 3600 ||
      !Number.isInteger(input.scene_count) || input.scene_count < 1 || input.scene_count > 100 ||
      typeof input.notes !== 'string' || input.notes.length > 500) {
    return invalid('INVALID_ANNOTATION_METADATA');
  }
  for (const [field, allowed] of Object.entries(ENUMS)) {
    if (!allowed.has(input[field])) return invalid('INVALID_ANNOTATION_' + field.toUpperCase());
  }
  const normalized = Object.freeze({
    ...input,
    source_ref: input.source_ref.trim(),
    reviewer_ref: input.reviewer_ref.trim(),
    reviewed_at: new Date(input.reviewed_at).toISOString(),
    notes: input.notes.trim(),
    annotation_version: '1.0',
    label: 'FACT',
    interpretation: 'HUMAN_OBSERVATION_NOT_AUTOMATED_VISUAL_QA'
  });
  return { ok: true, code: 'CREATIVE_ANNOTATION_VALID', label: 'FACT', annotation: normalized };
}

module.exports = { validateCreativeAnnotation, ANNOTATION_FIELDS: REQUIRED.slice() };
