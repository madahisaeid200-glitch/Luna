'use strict';

const ALLOWED_KEYS = new Set([
  'title', 'premise', 'hook', 'ending', 'duration_seconds',
  'format', 'scenes', 'characters', 'visual_notes', 'identity_lock_confirmed'
]);

function resultError(code) {
  return { ok: false, code, score: null, findings: [], recommendations: [] };
}
function textValue(value) {
  return typeof value === 'string' ? value.trim() : '';
}
function wordCount(value) {
  return textValue(value).split(/\s+/).filter(Boolean).length;
}
function scoreBand(score) {
  if (score >= 80) return 'strong';
  if (score >= 60) return 'promising';
  if (score >= 40) return 'needs_revision';
  return 'underdeveloped';
}

/**
 * Deterministic, offline creative preflight. It is a checklist assistant, not
 * an audience-performance predictor and not a substitute for editorial review.
 * No network, model, Instagram data, storage, or generation is used.
 */
function analyzeCreativeBrief(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return resultError('INVALID_BRIEF');
  if (Object.keys(input).some(key => !ALLOWED_KEYS.has(key))) return resultError('UNKNOWN_BRIEF_FIELD');

  const title = textValue(input.title);
  const premise = textValue(input.premise);
  const hook = textValue(input.hook);
  const ending = textValue(input.ending);
  if (!title || !premise || !hook || !ending) return resultError('TITLE_PREMISE_HOOK_ENDING_REQUIRED');
  if (!Number.isInteger(input.duration_seconds) || input.duration_seconds < 10 || input.duration_seconds > 900) {
    return resultError('INVALID_DURATION_SECONDS');
  }
  if (!['reel', 'short', 'episode'].includes(input.format)) return resultError('UNSUPPORTED_FORMAT');
  if (!Array.isArray(input.scenes) || input.scenes.length < 2 || input.scenes.length > 20) {
    return resultError('SCENE_COUNT_OUT_OF_RANGE');
  }
  if (input.scenes.some(scene => !scene || typeof scene !== 'object' || Array.isArray(scene) ||
      typeof scene.summary !== 'string' || !scene.summary.trim() ||
      !Number.isInteger(scene.seconds) || scene.seconds < 1 || scene.seconds > 300)) {
    return resultError('INVALID_SCENE_RECORD');
  }
  const sceneTotal = input.scenes.reduce((sum, scene) => sum + scene.seconds, 0);
  if (Math.abs(sceneTotal - input.duration_seconds) > Math.max(3, input.duration_seconds * 0.1)) {
    return resultError('SCENE_DURATION_MISMATCH');
  }
  if (input.characters !== undefined && (!Array.isArray(input.characters) ||
      input.characters.some(name => typeof name !== 'string' || !name.trim()))) {
    return resultError('INVALID_CHARACTER_LIST');
  }
  if (input.visual_notes !== undefined && typeof input.visual_notes !== 'string') {
    return resultError('INVALID_VISUAL_NOTES');
  }
  if (input.identity_lock_confirmed !== undefined && typeof input.identity_lock_confirmed !== 'boolean') {
    return resultError('INVALID_IDENTITY_LOCK_FLAG');
  }

  const findings = [];
  const recommendations = [];
  const scores = {};

  const hookWords = wordCount(hook);
  scores.hook = hookWords >= 5 && hookWords <= 28 ? 85 : hookWords > 28 ? 55 : 40;
  if (scores.hook < 80) {
    findings.push({ area: 'hook', severity: 'warning', code: 'HOOK_CLARITY_REVIEW' });
    recommendations.push('Rewrite the opening as one immediately understandable visual question, surprise, or conflict.');
  }

  const premiseWords = wordCount(premise);
  const hasConflict = /\b(think|thought|mistake|wrong|secret|surprise|believe|misunderstand|but|however|because|assume|jealous|lost|forgot|instead)\b|[؟?]/i.test(premise);
  scores.story = Math.min(100, 35 + (premiseWords >= 12 ? 25 : 0) + (hasConflict ? 25 : 0) + (ending.length >= 12 ? 15 : 0));
  if (!hasConflict) {
    findings.push({ area: 'story', severity: 'warning', code: 'CENTRAL_CONFLICT_NOT_EXPLICIT' });
    recommendations.push('Make the misunderstanding or central conflict explicit before adding more scenes.');
  }

  const sceneCount = input.scenes.length;
  const averageScene = sceneTotal / sceneCount;
  const formatTarget = input.format === 'episode' ? [3, 8] : [3, 7];
  scores.pacing = sceneCount >= formatTarget[0] && sceneCount <= formatTarget[1] &&
    averageScene <= (input.format === 'episode' ? 75 : 15) ? 85 : 55;
  if (scores.pacing < 80) {
    findings.push({ area: 'pacing', severity: 'warning', code: 'SCENE_PACING_REVIEW' });
    recommendations.push('Check whether each scene changes the situation; shorten repeated beats and reserve time for the payoff.');
  }

  const endingWords = wordCount(ending);
  const endingHasPayoff = /\b(reveal|realize|realise|discover|surprise|laugh|funny|twist|apolog|kiss|hug|finally|instead|turns out|payoff)\b|[!؟]/i.test(ending);
  scores.ending = endingWords >= 5 && endingHasPayoff ? 85 : endingWords >= 5 ? 60 : 35;
  if (scores.ending < 80) {
    findings.push({ area: 'ending', severity: 'warning', code: 'ENDING_PAYOFF_REVIEW' });
    recommendations.push('Give the ending a visible emotional or comic payoff that resolves or cleverly reframes the opening conflict.');
  }

  const sceneSummaries = input.scenes.map(scene => scene.summary.trim().toLowerCase());
  const uniqueScenes = new Set(sceneSummaries);
  scores.progression = uniqueScenes.size === sceneSummaries.length ? 85 : 45;
  if (scores.progression < 80) {
    findings.push({ area: 'continuity', severity: 'warning', code: 'REPEATED_SCENE_BEATS' });
    recommendations.push('Differentiate repeated scene beats so every scene advances the misunderstanding or changes a character reaction.');
  }

  const visualNotes = textValue(input.visual_notes);
  const visualSignals = ['lighting', 'camera', 'shot', 'location', 'wardrobe', 'hand', 'motion', 'continuity', 'realistic', 'photorealistic'];
  const visualSignalCount = visualSignals.filter(word => visualNotes.toLowerCase().includes(word)).length;
  scores.visual_plan = visualNotes.length === 0 ? 35 : Math.min(90, 35 + visualSignalCount * 11);
  if (scores.visual_plan < 70) {
    findings.push({ area: 'visual_realism', severity: 'warning', code: 'VISUAL_BRIEF_TOO_THIN' });
    recommendations.push('Specify shot size, camera movement, lighting, location continuity, wardrobe, natural hand/body motion, and realistic skin/hair detail.');
  }

  if (input.identity_lock_confirmed !== true) {
    findings.push({ area: 'character_consistency', severity: 'blocker', code: 'IDENTITY_LOCK_NOT_CONFIRMED' });
    recommendations.push('Confirm approved canonical face references and lock facial geometry, hairline, eye color, and body proportions before any image or video generation.');
  }
  if (input.characters && input.characters.length === 0) {
    findings.push({ area: 'continuity', severity: 'warning', code: 'CAST_NOT_SPECIFIED' });
    recommendations.push('Name the on-screen characters to prevent accidental cast drift.');
  }

  const weights = { hook: 20, story: 20, pacing: 15, ending: 15, progression: 15, visual_plan: 15 };
  const score = Math.round(Object.entries(weights).reduce((sum, [key, weight]) => sum + scores[key] * weight, 0) / 100);
  const blockers = findings.filter(item => item.severity === 'blocker').length;
  return {
    ok: true,
    code: 'CREATIVE_PREFLIGHT_COMPLETE',
    score,
    rating: scoreBand(score),
    production_readiness: blockers ? 'BLOCKED_PENDING_IDENTITY_APPROVAL' : score >= 75 ? 'EDITORIAL_REVIEW_READY' : 'REVISION_RECOMMENDED',
    scores,
    findings,
    recommendations,
    scene_total_seconds: sceneTotal,
    duration_delta_seconds: sceneTotal - input.duration_seconds,
    evidence_scope: 'DETERMINISTIC_SCRIPT_CHECKLIST_ONLY',
    performance_prediction: false,
    generation_authorized: false
  };
}

const LUNACreativePreflight = Object.freeze({ analyzeCreativeBrief, scoreBand });
if (typeof module !== 'undefined' && module.exports) module.exports = LUNACreativePreflight;
if (typeof window !== 'undefined') window.LUNACreativePreflight = LUNACreativePreflight;
