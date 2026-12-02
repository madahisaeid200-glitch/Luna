# First-scene identity QA gate — LUNA + LEO

Status: implementation contract only; generation remains locked.

## Why this gate exists

A first scene cannot be identity-approved by comparing it only with a text description or by comparing later scenes with that first generated scene. If scene 1 begins with the wrong face, later-scene continuity can consistently preserve the wrong face.

The first scene must be checked independently against the two exact, user-approved character anchors.

## Required inputs

The server must resolve both anchors from its authoritative character-reference registry and private asset store:

- one active, approved LUNA candidate with exact candidate ID, approval record, lineage record, SHA-256, byte length, and verified asset bytes;
- one active, approved LEO candidate with the same evidence fields.

The client must not be allowed to nominate an approval status, asset locator, digest, or reference bytes as authoritative. Missing, revoked, ambiguous, malformed, or integrity-failing anchors block the check.

The current LUNA and LEO candidates remain provisional. This contract does not approve either candidate.

## Required comparisons

Run two separate identity comparisons against the same proposed first-scene image:

1. LUNA anchor versus first-scene image: compare only the visible LUNA face and identity-bearing features.
2. LEO anchor versus first-scene image: compare only the visible LEO face and identity-bearing features.

Each comparison must return a strict machine-readable result with PASS or FAIL, a confidence/uncertainty indication if supported, and concrete mismatch observations. A combined both-look-similar judgement is insufficient. The target face must be clearly visible and large enough to assess; otherwise the result is FAIL/UNCLEAR.

The identity check is additional to, not a replacement for, the existing first-scene checks:

- exactly two physical adult leads and no third person;
- no faces or people in artwork, screens, mirrors, reflections, or decorative objects;
- photorealism score at or above the configured threshold;
- hands/anatomy score at or above the configured threshold;
- no unresolved visible defects.

## Acceptance rule

The first scene passes only if all of the following are true:

- both server-resolved anchors pass their registry, approval, lineage, and byte-integrity checks;
- LUNA face match is PASS;
- LEO face match is PASS;
- cast, artwork, realism, anatomy, and defect checks all pass;
- the results are bound to the exact candidate-scene digest and the exact two anchor digests.

Any missing result, timeout, uncertain/obscured face, model-format deviation, registry/storage error, or digest mismatch fails closed. Do not fall back to text-only prompting or scene-1-to-scene-2 comparison.

## Later-scene continuity

After scene 1 passes, later scenes must still be compared against both approved anchors as well as the accepted scene-1 frame. Passing scene-1 continuity alone is not enough to excuse drift from either canonical face.

## Security and cost boundary

- This gate is QA only; it does not grant generation permission.
- It must run only after a separately authorized, bounded generation request has produced a candidate frame.
- No automatic paid-provider fallback; no provider call or budget claim during preflight.
- Store only structured QA evidence and digests in diagnostics; do not log private reference bytes, access tokens, or raw identity credentials.
- Production remains untouched. Implement and validate this contract in isolated Preview first.

## Minimum regression cases

1. Both anchors match: identity gate may pass if every other QA check passes.
2. LUNA fails while LEO passes: reject.
3. LEO fails while LUNA passes: reject.
4. Either face obscured, too small, or turned away: reject.
5. Either anchor missing, revoked, duplicated, cross-character, or hash-mismatched: reject before visual QA.
6. Candidate frame bytes differ from the bytes whose QA result was recorded: reject.
7. QA service timeout, malformed response, or missing explicit PASS: reject.
8. Later scene matches scene 1 but drifts from either approved anchor: reject.

No reference is approved and no image/video generation is authorized by this document.

## Offline evidence-contract validator

`diagnostics/first-scene-identity-assessment.mjs` validates the shape and binding of a future vision model's structured output. It does not load images or call a model. It requires:

- separate LUNA and LEO assessments with distinct detected subject IDs;
- exact candidate and anchor digests bound to the same proposed-scene digest;
- explicit PASS, visible/assessable face, and confidence/match scores at or above a hard minimum of 0.90 (the caller may raise, but never lower, either threshold);
- complete assessment provenance and no reported mismatch observations.

Malformed, missing, uncertain, cross-bound, low-confidence, or contradictory evidence is rejected. A successful validation is only acceptance of model-reported QA evidence; it is not definitive identity proof and always returns `generationAuthorized: false`.

The offline test suite exercises these rejection cases. No image bytes, external vision service, AI binding, provider quota, or generation path is used. A real vision adapter remains disabled until the user explicitly approves the provider, data transfer, and bounded cost/free-tier conditions.
