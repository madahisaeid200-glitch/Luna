# LUNA + LEO: Real Visual Identity Verification Plan

**Status: specification only — no vision adapter is implemented or authorized by this document.**

## Why this gate exists

The current `validateFirstSceneIdentityAssessment` function validates the structure, provenance fields, digest bindings, and reported scores of an assessment supplied to it. It does not decode an image, detect a face, calculate an embedding, compare pixels, or independently verify the model's claims.

A reported `confidence` or `matchScore` of 0.90 or higher is therefore not a measured identity guarantee. The current validator must remain evidence-validation only and must never authorize image or video generation.

## Required architecture before visual generation can be enabled

1. **Trusted anchors**
   - Approve one adult LUNA anchor and one adult LEO anchor independently through an explicit human review.
   - Store original image bytes in a private, access-controlled object store; keep only immutable identifiers and SHA-256 digests in the trusted registry.
   - Verify bytes against the registered digest every time they are resolved. Reject public URLs, client-supplied replacement anchors, missing objects, digest mismatches, and ambiguous lineage.
   - Never treat experimental candidates or generated scene frames as new trusted anchors without a separate human approval.

2. **Actual image analysis**
   - Implement a server-side vision adapter that receives the exact decoded scene image bytes and trusted anchor bytes. It must not accept caller-supplied scores as analysis results.
   - Record the adapter name/version, model identifier/version, preprocessing version, image dimensions, detected face regions, quality measurements, and SHA-256 digests of every input.
   - Detect and assess each visible lead separately. A face that is too small, occluded, blurred, profile-only, or otherwise unsuitable must produce an inconclusive/reject result, not a pass.
   - Compare LUNA only to the approved LUNA anchor and LEO only to the approved LEO anchor. Also check that the two scene detections are distinct subjects.
   - Compare every later scene against the approved anchor and against the accepted identity evidence from scene one. Do not use a previous unverified frame as a trusted identity source.

3. **Calibrated decisions**
   - Do not assume a generic 0.90 score is meaningful across models or preprocessing pipelines.
   - Calibrate thresholds using a documented, consented evaluation set containing same-person variations and hard negative pairs, including similar-looking different people.
   - Measure false-accept and false-reject rates separately for LUNA and LEO, across lighting, pose, expression, camera distance, resolution, and occlusion conditions.
   - Pin the model and preprocessing versions used to establish thresholds. Any change invalidates prior calibration until re-evaluated.
   - Return PASS only when all required checks are measurable and meet calibrated thresholds. Return REJECT for mismatch and INCONCLUSIVE for insufficient evidence. Both REJECT and INCONCLUSIVE block generation.

4. **Separate visual-quality gates**
   - Identity similarity is not a substitute for checking anatomy, hands, body proportions, face/neck continuity, lighting, reflections, extra faces, clothing continuity, motion coherence, or scene-to-scene temporal consistency.
   - Evaluate these separately with explicit evidence and human review during the initial pilot. Do not combine them into one opaque confidence number.
   - Preserve the user's target: photorealistic but natural-looking adult characters, with consistent faces and bodies and no obvious AI artifacts.

5. **Fail-closed generation integration**
   - Run analysis on the exact candidate image/video frames that would be used. Bind each assessment to their cryptographic digests.
   - Require trusted anchors, verified object bytes, calibrated vision results, all per-character checks, separate visual-quality checks, and an authorized one-shot budget before any paid provider call.
   - A missing adapter, timeout, malformed output, model/version drift, missing face, uncertain match, storage error, or budget error must block generation.
   - Do not silently fall back to a text-only model or trust client-side evidence.
   - Keep all provider calls disabled in offline tests. Use mocks and fixtures only until the isolated Preview infrastructure and explicit cost controls are verified.

## Required test matrix

- Correct LUNA and LEO identities under varied pose, expression, lighting, camera distance, and resolution.
- LUNA/LEO swapped; one lead replaced by a similar-looking different person; one or both leads missing.
- Duplicate detection where one face is incorrectly assigned to both characters.
- Occlusion, blur, profile-only, small face, reflections, screens, posters, and extra background faces.
- Modified anchor bytes, modified scene bytes, stale registry entry, missing private object, and digest mismatch.
- Adapter timeout, unavailable model, malformed response, model-version drift, and threshold/configuration corruption.
- Scene-one to later-scene identity drift, including face/neck mismatch and body/wardrobe continuity failures.
- Proof that every negative or inconclusive case blocks provider invocation and consumes no generation budget.

## Release gates

| Gate | Required evidence | Current status |
|---|---|---|
| Trusted LUNA and LEO anchors | Human approval + private object bytes + verified digests | Not verified |
| Live private object resolver | Isolated Preview integration test against private storage | Not verified |
| Real vision adapter | Actual image decoding and independently computed measurements | Not implemented |
| Calibrated identity thresholds | Evaluation report with false-accept/false-reject measurements | Not available |
| Visual and temporal quality checks | Separate repeatable checks plus human review | Not implemented |
| Generation authorization | End-to-end fail-closed integration with one-shot budget and no production leakage | Not enabled |

## Safe next sequence

1. Finish isolated Preview provisioning and verify Access, the dedicated Durable Object namespace, and private storage without copying Production resources.
2. Select a vision provider/model only after comparing image-quality performance, privacy terms, cost, and ability to process private image bytes. Do not invoke it during setup or offline CI.
3. Build the server-side adapter and a small consented evaluation set; keep its result separate from the current model-reported assessment validator.
4. Calibrate thresholds and run the negative test matrix in isolated Preview with generation still disabled.
5. Have a human review the first LUNA/LEO scene and multiple later scenes for identity, anatomy, motion, and realism before any controlled generation pilot.
6. Only then consider a separately approved, tightly capped generation test. Never automatically unlock Production.

**Bottom line:** passing current software tests proves fail-closed contracts and data validation, not photorealism or real face consistency. Visual generation stays locked until the live evidence above exists.
