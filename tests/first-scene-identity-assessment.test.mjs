import assert from "node:assert/strict";
import { validateFirstSceneIdentityAssessment } from "../diagnostics/first-scene-identity-assessment.mjs";

const scene = "a".repeat(64);
const lunaAnchor = "b".repeat(64);
const leoAnchor = "c".repeat(64);

function fixture() {
  return {
    assessmentId: "assessment-fixture-001",
    engine: "offline-fixture",
    model: "mock-vision-model",
    assessedAt: "2026-12-02T12:00:00.000Z",
    sceneSha256: scene,
    characters: {
      LUNA: {
        assessmentId: "assessment-fixture-001",
        characterId: "LUNA", candidateId: "LUNA-APPROVED-001",
        anchorSha256: lunaAnchor, boundAnchorSha256: lunaAnchor,
        sceneSha256: scene, subjectId: "face-left",
        decision: "PASS", faceVisible: true, faceAssessable: true,
        confidence: 0.97, matchScore: 0.96, mismatchObservations: []
      },
      LEO: {
        assessmentId: "assessment-fixture-001",
        characterId: "LEO", candidateId: "LEO-APPROVED-001",
        anchorSha256: leoAnchor, boundAnchorSha256: leoAnchor,
        sceneSha256: scene, subjectId: "face-right",
        decision: "PASS", faceVisible: true, faceAssessable: true,
        confidence: 0.96, matchScore: 0.95, mismatchObservations: []
      }
    }
  };
}

let result = validateFirstSceneIdentityAssessment(fixture());
assert.equal(result.accepted, true);
assert.equal(result.code, "BOTH_CHARACTER_MODEL_ASSESSMENTS_ACCEPTED");
assert.equal(result.generationAuthorized, false);
assert.equal(result.generationStarted, false);
assert.equal(result.providerCalled, false);

let input = fixture();
input.characters.LUNA.decision = "FAIL";
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "IDENTITY_MATCH_NOT_PASSED");
assert.equal(result.characterId, "LUNA");

input = fixture();
input.characters.LEO.confidence = 0.89;
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "IDENTITY_CONFIDENCE_BELOW_THRESHOLD");
assert.equal(result.characterId, "LEO");

input = fixture();
input.characters.LUNA.matchScore = 0.89;
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "IDENTITY_MATCH_SCORE_BELOW_THRESHOLD");

input = fixture();
input.characters.LEO.sceneSha256 = "d".repeat(64);
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "SCENE_BINDING_MISMATCH");

input = fixture();
input.characters.LEO.boundAnchorSha256 = "d".repeat(64);
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "ANCHOR_BINDING_INVALID");

input = fixture();
input.characters.LEO.subjectId = input.characters.LUNA.subjectId;
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "CHARACTERS_NOT_DISTINCT_SUBJECTS");

input = fixture();
input.characters.LUNA.faceAssessable = false;
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "FACE_NOT_ASSESSABLE");

input = fixture();
input.characters.LEO.mismatchObservations = ["jawline differs"];
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "IDENTITY_MISMATCH_OBSERVATIONS_PRESENT");

input = fixture();
input.characters.LEO.boundAnchorSha256 = 17;
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "ANCHOR_BINDING_INVALID");

input = fixture();
delete input.characters.LEO;
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "CHARACTER_ASSESSMENT_MISSING");

input = fixture();
input.assessedAt = "not-a-date";
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "ASSESSMENT_PROVENANCE_INCOMPLETE");

input = fixture();
result = validateFirstSceneIdentityAssessment(input, { minConfidence: 0.89 });
assert.equal(result.code, "INVALID_ASSESSMENT_THRESHOLDS");

input = fixture();
input.characters.LEO.assessmentId = "different-assessment";
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "ASSESSMENT_ID_MISMATCH");

input = fixture();
input.characters.LEO.confidence = 1.01;
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "IDENTITY_CONFIDENCE_BELOW_THRESHOLD");

input = fixture();
input.characters.LEO.anchorSha256 = lunaAnchor;
input.characters.LEO.boundAnchorSha256 = lunaAnchor;
result = validateFirstSceneIdentityAssessment(input);
assert.equal(result.code, "CHARACTER_ANCHORS_NOT_DISTINCT");

input = fixture();
result = validateFirstSceneIdentityAssessment(input, { minConfidence: 1.1 });
assert.equal(result.code, "INVALID_ASSESSMENT_THRESHOLDS");

console.log("PASS: two separate character assessments require bound scene and anchor digests.");
console.log("PASS: low-confidence, failed, obscured, missing, malformed and cross-bound evidence fail closed.");
console.log("PASS: same detected subject cannot satisfy both character identities.");
console.log("PASS: acceptance is QA evidence only and never authorizes generation or calls a provider.");
