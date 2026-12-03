# LUNA / LEO episode QA report contract

## Purpose

`buildEpisodeQaReport()` combines three already-produced evidence layers into
one deterministic per-episode status:

1. Scene-level visual QA evidence from the vision adapter.
2. Video temporal QA evidence bound to a video digest and ordered sampled frames.
3. Face-geometry continuity evidence for LUNA and LEO, bound to the same video
   and ordered sampled-frame manifest.
4. Optional, provenance-bound scene defect findings, ranked by severity and
   attached to the exact scene evidence digest.

The aggregator does not decode media, inspect pixels, call a provider, perform
face recognition, or authorize image/video generation. The scene adapter
requires explicit consent, transfer approval, provider-license approval, and
separate allowlists for both provider IDs and exact model IDs before it can
accept provider-reported evidence.

## Episode states

- `PASS`: every expected scene and both video evidence layers passed their
  evidence contracts and match the exact scene/frame manifests.
- `REVIEW`: evidence is missing or incomplete. Human review is required.
- `REJECT`: evidence is rejected, malformed, contradictory, or does not match
  the episode's declared media provenance.

A `PASS` is not a biometric identity result, human approval, publication
approval, or generation authorization. The report always sets
`identityVerified: false`, `humanReviewRequired: true`,
`generationAuthorized: false`, and `generationStarted: false`.

## Provenance binding

Each scene result must match the declared scene ID, order, and SHA-256 digest.
The video manifest must contain unique non-negative frame indexes, strictly
increasing non-negative timestamps, and valid SHA-256 frame digests.

Both temporal and face-geometry assessments must match:

- the exact video SHA-256;
- the sampled-frame count;
- the SHA-256 digest of the canonical ordered frame manifest; and
- the exact ordered frame manifest itself.

The frame-manifest digest is computed from ordered
`[index, timestampMs, lowercaseSha256]` tuples by
`diagnostics/video-frame-manifest.mjs`.

## Safety boundary

These checks validate provider-reported evidence structure and provenance.
They do not establish that the provider's visual judgments are correct. A
human must inspect the media and approve it separately. The current pipeline
has no live vision provider or production generation authorization path.


## Server trust boundary

The authenticated Worker exposes `mode: "episode_qa"`, which reads only an
episode identifier and returns a fail-closed `REVIEW` response while no
trusted server-side provider is configured. Client-supplied scene assessments,
video assessments, scores, `accepted`, `identityVerified`, and generation
flags are ignored. The route makes no provider or generation calls.

The offline aggregator above remains a contract validator for trusted
server-owned evidence only. It must not be called with browser-submitted
assessment objects in production. A future provider integration must fetch
media from a server-controlled asset registry, verify its provenance, execute
the visual/video validators inside the Worker or a trusted server service,
and then pass only those internally produced results to the aggregator.
Until that exists, the Worker gate always returns `REVIEW`; no PASS is
possible through this endpoint.


## Assessment replay protection

Every accepted scene must carry a non-empty provider assessment identifier,
and that identifier must be unique within the episode report. Reusing one
assessment ID for multiple scenes is rejected as
`EPISODE_SCENE_ASSESSMENT_REPLAYED`; this prevents a single provider result
from being counted as independent evidence for multiple scene assets.


## Image content-type verification

Before any provider call, the visual QA adapter checks the image's binary
signature against its declared MIME type for PNG, JPEG, and WebP. A mismatch
is rejected as `IMAGE_SIGNATURE_MISMATCH`; the provider is not called. This
prevents an untrusted MIME label from being treated as proof of the actual
uploaded file format.


WebP verification also checks that the RIFF container's declared byte length
matches the actual payload length, in addition to the RIFF/WEBP identifiers.


## Video assessment provenance and replay protection

Both accepted video evidence layers must carry non-empty assessment IDs and
model identifiers. The temporal and face-geometry assessment IDs must be
different within one episode report. Missing identifiers are rejected as
`EPISODE_VIDEO_QA_ASSESSMENT_ID_INVALID`; reusing an ID across the two layers
is rejected as `EPISODE_VIDEO_QA_ASSESSMENT_REPLAYED`. This is evidence
traceability only; it does not prove that the named model actually inspected
the media or that its assessment is correct.


## Fictional-character appearance anchor continuity

`validateCharacterAppearanceContinuity()` adds a separate evidence contract
for checking LUNA and LEO independently against their designated reference
assets across the ordered episode scenes. Each anchor is bound by both a
server-owned asset ID and SHA-256 digest; each scene is bound by its scene ID
and image digest. The provider evidence must preserve the correct LUNA/LEO
anchor assignment, include both characters as visible and assessable, and
report a similarity score meeting the configured threshold. Swapped anchors,
scene reordering, digest mismatches, missing observations, and low scores
fail closed.

The default minimum similarity is 0.90. This is a provisional engineering
threshold, not a scientifically calibrated quality boundary. It must be
validated against a licensed, human-reviewed set of LUNA/LEO test renders
before any operational use. The module does not compute similarity, inspect
pixels, identify a real person, verify biometric identity, or authorize
generation. It only validates evidence reported by a future trusted provider.
It is currently an offline-tested building block and is not wired into the
Worker's production episode gate.


Before accepting appearance evidence, the validator also requires the same
explicit opt-in controls as the scene QA adapter: QA enabled, user consent,
external-transfer approval, provider-license approval, and non-empty
provider/model allowlists. The evidence's provider and exact model identifiers
must match those allowlists. Missing approval or an unapproved provider/model
fails closed. These controls are required even though this validator itself
does not make a network request; they document the approvals required for the
upstream provider assessment that produced the evidence.


## Per-scene LUNA / LEO appearance results in the episode report

The unified `buildEpisodeQaReport()` now requires a successful
`characterAppearance` evidence result before the episode can report
`PASS`. Missing appearance evidence returns `REVIEW`. The report checks
that the appearance assessment belongs to the same episode, carries a unique
assessment ID, and contains exactly two ordered score rows per expected scene:
LUNA first, then LEO. Each score must meet the assessment's configured
minimum-similarity threshold. Reordered scenes, swapped character labels,
low scores, malformed evidence, and reused assessment IDs are rejected.

The report emits `characterAppearanceResults` with a separate LUNA and LEO
similarity score for every scene, plus `characterAppearanceStatus`. This is
traceable provider-reported evidence, not a pixel-level measurement performed
by the report aggregator. The validator that creates this evidence must run
inside a trusted server boundary; browser-supplied scores are not trusted.
The authenticated Worker gate remains fail-closed until that server-side
provider and asset path are configured.


## Scene defect prioritization and regeneration recommendations

`prioritizeSceneDefects()` converts trusted, already-produced findings into
an ordered per-scene action list. Supported categories are face, neck, hands,
lighting, motion, body proportions, character consistency, and environment.
Findings below 0.60 confidence are not promoted into the confirmed defect
list. Remaining findings are sorted by severity (critical, high, medium, low),
then confidence.

Critical/high findings mark the scene `ACTION_REQUIRED` and recommend
targeted regeneration; medium findings remain `REVIEW`. The output includes
a fixed corrective action for each defect category and retains scene and
character attribution. This is prioritization only: the module does not
inspect images or video, infer defects, call a provider, modify assets, or
start regeneration. Every result requires human review, and both
`regenerationAuthorized` and `regenerationStarted` remain false.


## Defect finding provenance and consent policy

The scene defect prioritizer requires an explicit enabled policy with confirmed
consent, external-transfer approval, provider-license approval, and non-empty
provider/model allowlists. Each scene must carry an ordered evidence record
whose scene ID, SHA-256 digest, provider ID, model ID, and assessment ID are
validated. Every defect finding must repeat and exactly match that scene's
evidence identifiers. Findings that cannot be bound to the exact scene digest
and assessment are rejected rather than ranked.

This protects the prioritizer from accidentally treating detached or
cross-scene findings as valid evidence. It remains an offline contract
validator; policy flags are declarations that must be authorized and enforced
by the trusted server integration, not proof that consent or a provider
license has independently been verified.


The unified episode report can optionally include `sceneDefectReport`. When
`defectFindings` are supplied, the report requires the explicit defect policy
and ordered per-scene evidence records. It verifies every finding against the
matching scene digest, provider, model, and assessment ID before adding
prioritized recommendations. Missing policy produces `REVIEW`; malformed or
unbound findings produce `REJECT`. If no defect findings are supplied, the
report leaves `sceneDefectReport` null rather than interpreting absence of
findings as proof that no defects exist.

A defect priority of `ACTION_REQUIRED` is an advisory result and does not
change the episode's evidence-contract status or authorize regeneration.
