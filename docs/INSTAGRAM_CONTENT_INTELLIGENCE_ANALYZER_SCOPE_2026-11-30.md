# Instagram Content Intelligence Analyzer — Product Scope

Date: 2026-11-30
Status: planned capability; not implemented or connected

## Product intent

Add an Instagram Content Intelligence Analyzer inside the LUNA Studio / Episode Producer workflow. Its purpose is to turn trustworthy Instagram performance evidence and content observations into specific, reviewable production decisions for the next LUNA + LEO video. This is an additive capability, not a change to the current engineering sequence or a replacement for the realism, identity-lock, safety, and budget gates.

## Core workflow

1. Select an Instagram account, post/reel, or a set of comparable posts.
2. Ingest only authorized data: official Instagram insights/API where access and permissions are available, or a user-provided export/manual metrics snapshot. Record source, capture time, account/post scope, and metric definitions.
3. Validate completeness, units, time windows, duplicate records, and metric compatibility. Never silently mix reach with plays, views with accounts reached, or incomparable retention windows.
4. Analyze the creative itself: opening hook, first-frame clarity, story premise, pacing, scene changes, duration, visual quality, audio, captions, CTA, and ending/payoff.
5. Compare against the account's own baseline and comparable content cohorts. Separate measured facts, correlations, hypotheses, and recommendations.
6. Produce an actionable brief for the Episode Producer: retain/change the format, rewrite or reorder story beats, adjust duration/pacing, test another hook, or create a controlled variant.
7. Require human approval before changing the story, character behavior, canonical appearance, production plan, or publishing anything.
8. After publication, attach the new results to the experiment so the system can learn from outcomes.

## Analysis modules

- Performance: views/plays, reach, watch time and average watch time where available, retention/completion where available, shares, saves, comments, profile actions, follows, and engagement rates with explicit denominators.
- Creative diagnostics: hook strength, clarity, narrative progression, pacing, visual continuity, character consistency, sound/caption alignment, and payoff.
- Cohort comparison: compare like with like (Reels to Reels, similar durations, similar publication windows and account size where possible); show sample size and uncertainty.
- Story and format decision support: recommend a format change only when evidence supports it; otherwise suggest a small controlled experiment rather than a wholesale pivot.
- Experiment planner: define one primary variable, hypothesis, success metric, comparison window, and stop/continue rule. Avoid changing hook, duration, story, audio, and CTA all at once.
- Learning loop: link recommendations to the published episode and its later measured results; track whether a recommendation helped, hurt, or was inconclusive.
- Trend and competitor research (later phase): time-stamped, source-linked observations; distinguish public observations from private account insights; no unsupported claims about algorithm secrets.

## Reliability contract

- Never promise a literally error-free analyzer. Design for measurable reliability, explicit uncertainty, reproducible calculations, validation, and correction.
- Every numeric claim must retain provenance, timestamp, unit, definition, and scope.
- Missing or incompatible metrics must be marked unavailable; never fabricated, inferred as fact, or silently imputed.
- Label outputs as FACT, CALCULATION, HYPOTHESIS, or RECOMMENDATION.
- Show confidence and reasons; abstain when sample size or data quality is insufficient.
- Prefer account-specific historical evidence over generic engagement folklore.
- Keep raw inputs and derived metrics traceable; version analysis logic so results can be reproduced.
- Do not claim access to private Instagram Insights unless an authorized integration or supplied export actually provides it.
- Respect platform terms, account authorization, privacy, copyright, and rate limits. Do not scrape private data or request passwords.

## Episode Producer integration

The analyzer should return a structured creative brief with:
- observed strengths and weaknesses;
- evidence and data-quality warnings;
- recommended action and rationale;
- exact story/scene/hook changes proposed;
- expected trade-offs and uncertainty;
- a controlled alternative/test variant;
- approval state and link to the resulting episode.

The Producer must preserve LUNA/LEO identity locks and canonical reference gates. The analyzer may recommend story or format changes, but cannot bypass reference approval, generation budget authorization, human approval, or publishing controls.

## Delivery phases (do not disrupt current project routine)

A. Product contract and metric dictionary.
B. Offline analyzer with synthetic fixtures and deterministic calculations; test missing, malformed, duplicate, and incomparable data.
C. Import workflow for authorized Instagram Insights exports, with provenance and schema validation.
D. Account connection through official supported authorization/API only if available and explicitly approved; no password collection.
E. Creative analysis and Episode Producer recommendation interface.
F. Experiment tracking and post-publication learning loop.
G. Optional trend/competitor intelligence with citations and freshness labels.

## Implemented offline foundation (2026-11-30)

- `diagnostics/instagram-metric-observation.cjs` validates metric provenance and derives confidence from source/quality; callers cannot self-assign confidence.
- `diagnostics/instagram-owner-export-batch.cjs` validates owner-attested JSON batches, timestamps, timezone, duplicates, and null-versus-zero semantics. It does not prove ownership or persist data.
- `diagnostics/instagram-engagement-calculator.cjs` calculates engagement rate by reach only when reach and all four interaction counts (likes, comments, shares, saves) are available for the exact same media item and measurement window. It rejects missing/duplicate/incompatible metrics and zero reach; it never imputes missing values. The numerator and denominator definitions are retained with the result.
- `diagnostics/instagram-baseline-comparator.cjs` compares a content metric with a pre-defined like-for-like cohort only when at least five distinct baseline items are supplied. It requires exact metric, unit, period, source type, and cohort-key matches; reports median, median absolute deviation, and descriptive difference; rejects duplicates and zero-baseline percentage division; and never emits an automatic creative recommendation.
- These modules are offline foundations only. No Instagram account is connected and no Meta API data is being fetched.

## Current boundary

No Instagram account is connected, no live account data has been collected, no API permission was requested, and no scraping or Instagram request was made. Producer now contains a read-only report-import/viewer panel; no Worker behavior, generation flow, publishing flow, or character identity gate was changed.


## Implemented creative experiment proposer (2026-11-30)

- `diagnostics/instagram-creative-experiment.cjs` consumes descriptive baseline-comparison records and emits at most one controlled experiment proposal.
- Only a small allowlist of supported signals is actionable: below-baseline three-second view rate, completion rate, or average watch time; above-baseline shares-per-reach or saves-per-reach.
- Every input comparison must be structurally valid, sourced from META_API or OWNER_EXPORT, retain the descriptive-only interpretation, and include at least five baseline items. Manual entries and model estimates are not eligible to trigger proposals.
- The proposer selects one experiment using a fixed priority order, never combines multiple creative changes, and emits a hypothesis rather than a causal explanation. Unsupported or insufficient signals produce no recommendation.
- Every proposal explicitly preserves LUNA/LEO identity locks, requires human approval, and forbids automatic editing, generation, and publishing. It does not access Instagram, modify Producer UI, call a model, or persist data.
- Offline tests cover eligible and ineligible signals, sample size, source restrictions, malformed/duplicate evidence, one-variable selection, and human/identity/budget controls.

This proposer is an offline decision-support primitive only. It is not yet connected to the Producer, and it cannot infer creative annotations such as hook style, scene pacing, dialogue density, or CTA placement. Those annotations must be explicitly supplied and validated before any later scene-level diagnosis is attempted.


## Human-reviewed creative annotation schema (2026-11-30)

- `diagnostics/instagram-creative-annotation.cjs` validates a strict, versioned annotation for one content item: hook category, first-frame and premise clarity, pacing, CTA, payoff, duration, scene count, and a separately marked identity-consistency observation.
- Only `HUMAN_REVIEW` is accepted as the annotation source. Each record retains an opaque reviewer reference and review timestamp; unknown fields, unsupported enum values, invalid timestamps, and out-of-range duration/scene counts are rejected.
- `identity_consistency` is only a human observation (`PASS`, `FLAG`, or `NOT_ASSESSED`). It is not canonical character approval and cannot unlock image/video generation.
- The schema does not inspect video pixels, infer emotion, measure visual realism, or claim automated computer-vision accuracy. It does not collect account credentials, fetch Instagram data, persist records, or change a story.
- This supplies a reliable input contract for a future scene-level diagnostic. It is intentionally not yet wired to Producer or used to automatically rank creative quality.


## Side-by-side creative evidence reporter (2026-11-30)

- `diagnostics/instagram-creative-evidence-report.cjs` joins already validated baseline-comparison calculations with an independently validated human annotation for the exact same `source_ref`.
- The reporter rejects unvalidated comparison wrappers, malformed result records, duplicate metric comparisons, cross-item joins, and annotation-source mismatches.
- If no human annotation is supplied, it explicitly reports creative context as unavailable rather than filling gaps or guessing.
- Performance values remain labelled `CALCULATION`; creative observations remain labelled `FACT`; an eligible controlled test remains labelled `HYPOTHESIS` and `RECOMMENDATION`. The report explicitly says side-by-side evidence only and no causal inference.
- At most one existing allowlisted experiment proposal is included. Manual entries and model estimates can be displayed descriptively but cannot trigger an experiment.
- No automated creative diagnosis is inferred from the annotation. In particular, a human note about hook, pacing, or identity consistency is not claimed to explain a performance metric.
- Output is immutable at the report/performance/annotation wrapper level and explicitly states that no automatic changes, generation, or publishing occurred.

The reporter is an offline composition primitive only. It is not wired into Producer, does not fetch Instagram data, inspect video pixels, persist reports, or bypass human approval, identity locks, or generation-budget authorization. Its CI test uses synthetic fixtures and is not evidence of live account access or real-world performance.


- Mixed-provenance guard: owner-export/API comparisons may support the single allowlisted experiment proposal while manual/model-estimate rows remain visible as descriptive context only. Duplicate metric rows for the same media item are rejected. This is covered by the mixed-source fixture in the reporter test.


## Producer read-only evidence viewer (2026-11-30)

- `diagnostics/instagram-evidence-viewer.js` validates and renders a pre-built `buildCreativeEvidenceReport` JSON result in Producer. It does not calculate metrics itself and does not treat arbitrary pasted values as verified account data.
- The viewer requires the report wrapper, same-item source references, strict calculation fields, supported provenance labels, a validated human-review annotation when present, and explicit no-causal-inference/no-auto-action flags. Invalid or incomplete reports are rejected.
- The panel keeps performance calculations, human observations, and experiment recommendations visibly distinct. It identifies the content item, cohort, period, source type, sample size, and relative difference; it displays when human creative context is unavailable.
- Input is processed in the current page only. There is no localStorage/sessionStorage persistence, account authorization, API fetch, upload, generation, story modification, or publishing action.
- The Producer panel is intentionally read-only. Real analysis still requires authorized Meta/Instagram export data or owner-entered observations; synthetic CI fixtures do not represent real account performance.
- `tests/instagram-evidence-viewer.test.cjs` validates strict provenance, rejects malformed JSON, duplicate metrics, mismatched source references, invalid human annotations, and unsafe report flags. The PR quality-gates workflow runs this test offline.
