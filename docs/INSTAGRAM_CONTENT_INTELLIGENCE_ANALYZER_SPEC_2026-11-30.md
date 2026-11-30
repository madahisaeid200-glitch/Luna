# LUNA Instagram Content Intelligence Analyzer — implementation brief

Status: architecture/specification only. No Instagram account is connected, no Meta app or token exists in this repository, and no Instagram data has been fetched.

Research checked: 2026-11-30 against Meta developer documentation.

## Product objective

Give the LUNA Producer a decision-support layer that can:
1. Inspect an episode concept, hook, script, scene order, visual plan, audio plan, duration, and ending before production.
2. Compare the episode against LUNA's own historical performance once real account data is authorized and imported.
3. Recommend a format, hook rewrite, story restructuring, scene timing, pacing, and caption/CTA changes with explicit evidence and confidence.
4. Learn from outcomes without silently changing character identity, canon, or a user-approved story.
5. Separate observed facts, imported metrics, manual inputs, model interpretations, and estimates.

The analyzer must not promise guaranteed reach, virality, follower growth, or revenue.

## Official data access boundary

Meta documents Instagram Insights endpoints for Instagram Professional accounts and media objects:
- `GET /{ig-user-id}/insights` for account-level insights.
- `GET /{ig-media-id}/insights` for media-level insights.
- The current IG user insights reference lists metrics including reach, follower_count, profile_views, accounts_engaged, total_interactions, likes, comments, shares, saves, views, reposts, and audience/follower demographic families, with supported periods and time-range parameters documented per metric.
- The Instagram Media reference documents ownership and field limitations. Some media fields are unavailable for carousel child media; some counts may be hidden by the account owner; saves/shares/reposts have access-path and ownership limitations.
- Instagram API access is for Professional accounts (Business/Creator), not arbitrary personal accounts.
- Meta's overview describes app registration, access tokens, permission grants, Standard vs Advanced Access, App Review, and Business Verification requirements where Advanced Access is needed.
- Instagram Login and Facebook Login are distinct supported routes with different hostnames and permissions. Do not mix their tokens, permissions, or endpoints.

Consequences for LUNA:
- First-party analytics should connect only an account the owner controls and explicitly authorizes.
- Do not assume the API can read private analytics for competitor accounts or arbitrary public creators.
- Do not scrape private dashboards, bypass authentication, or infer unavailable metrics.
- Treat every metric as optional and versioned. A missing field is not zero.
- Watch-time and retention curves must not be promised as universally available. Use them only when the selected official endpoint/version actually returns them or the owner imports a verified export. Otherwise label them unavailable.
- Record API version, object type, metric name, period, retrieval time, timezone, account/media owner scope, and source response reference for each observation.

## Data model and provenance

Each metric observation:
- `source_type`: META_API | OWNER_EXPORT | MANUAL_ENTRY | MODEL_ESTIMATE
- `source_ref`: account/media ID or import batch ID (never an access token)
- `metric_name`, `value`, `unit`, `period`, `since`, `until`
- `retrieved_at`, `api_version`, `availability_status`
- `confidence`: HIGH for directly returned, validated data; MEDIUM for user-supplied exports with clear provenance; LOW for incomplete/manual estimates
- `limitations`: missing permission, unavailable metric, sampling/aggregation caveat, or owner-hidden value

Never transform null/missing into 0. Never compare incompatible periods, units, or definitions without an explicit normalization note.

## Analyzer pipeline

### A. Creative preflight (works before account connection)
- Hook clarity and time-to-payoff.
- Story premise, misunderstanding, escalation, emotional turn, payoff.
- Scene count, scene duration, shot variety, continuity, and cast consistency.
- LUNA/LEO identity-lock compliance; reject prompts that drift facial identity or body proportions.
- Visual realism risk checklist: faces, hands, anatomy, motion, lighting, reflections, background continuity, audio sync.
- Platform-format recommendation (Reel/Short/long-form) with reasons and uncertainty.
- Output: prioritized changes, rewritten hook/story option, revised beat sheet, and explicit before/after diff.

### B. Performance diagnosis (only with real metrics)
- Separate account-level trend from per-media results.
- Compare like with like: format, duration band, publication window, audience size band, language, and episode type.
- Compute ratios only when denominator and metric definitions are present (for example engagement-per-reach only when reach and the chosen engagement components are available).
- Distinguish correlation from causal claims. Do not say a hook caused performance from one post.
- Flag small samples and unstable comparisons; require repeated observations before treating a pattern as a production rule.

### C. Learning loop
- Store each published episode's approved script/format and its observed outcome snapshot.
- Generate hypotheses, not automatic rules.
- Track whether a suggested change was accepted and whether the next episode supports or contradicts the hypothesis.
- Keep a human approval step before modifying the next episode's story, format, or production brief.

## Recommendation confidence policy

- HIGH: direct, fresh, comparable first-party metrics + repeated pattern + no major missing fields.
- MEDIUM: direct data but small sample, mixed comparability, or one important missing metric.
- LOW: manual estimate, sparse sample, imported partial data, or qualitative-only evidence.
- NO DATA: do not rank or fabricate. Provide creative critique only.

Every recommendation must show: evidence used, sample size, comparison window, assumptions, missing data, confidence, and what would change the recommendation.

## Phased delivery

1. **Offline creative analyzer**: deterministic screenplay/shot/format checks plus structured AI critique. No account connection or provider call is required to design its schema; generation remains gated by current project safeguards.
2. **Manual performance import**: CSV/JSON owner export with strict schema validation, duplicate detection, units, timezone, and provenance.
3. **Meta OAuth/Insights integration**: only after owner authorization, app registration, permission review, secure token storage, and exact API-version/metric compatibility checks.
4. **Learning dashboard**: compare LUNA episodes, show trends and uncertainty, and recommend controlled experiments.
5. **Optional competitor creative review**: analyze user-provided public URLs or media files qualitatively, without claiming access to private analytics or scraping restricted data.

## Security and privacy requirements

- OAuth tokens must remain server-side in encrypted secret storage; never place them in Producer HTML, localStorage, logs, or Git.
- Request least-privilege scopes; explain each permission before consent.
- Provide disconnect/revoke and data deletion workflows.
- Store only the metrics required for the analysis; do not collect audience demographics unless separately justified and consented.
- Do not expose one connected account's data to another user.
- Handle token expiry, permission removal, rate limits, API errors, and metric deprecations explicitly.

## Acceptance criteria

- Missing metrics remain missing, not zero.
- Every chart/recommendation is traceable to source, timestamp, period, and API version.
- The system never labels a model estimate as an observed Instagram metric.
- It rejects incompatible comparisons and small-sample overconfidence.
- It distinguishes account insights from per-media insights.
- It never claims competitor private analytics are accessible.
- It cannot silently rewrite an approved LUNA/LEO story or identity.
- Offline creative preflight remains usable without connecting Instagram.

## Official Meta references

- Insights overview, access levels, permissions, App Review and Business Verification: https://developers.facebook.com/docs/insights/overview/
- Insights endpoints: https://developers.facebook.com/docs/insights/references/
- Instagram Professional account insights (current Graph API reference): https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user/insights
- Instagram media fields and limitations: https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/v21.0/
- Instagram API Login migration/changelog: https://developers.facebook.com/docs/instagram-platform/instagram-api/changelog/

## Implemented offline contract

The first data-contract layer is now present in `diagnostics/instagram-metric-observation.cjs`. It strictly validates source type, metric name, unit, period, retrieval timestamp, optional time range, API version, availability state, and metric quality. Confidence is derived rather than accepted from input:
- HIGH: available, directly observed Meta API value.
- MEDIUM: Meta-estimated value or observed owner export.
- LOW: manual/user-reported or model-estimated value; also any unavailable metric.
- Missing/permission-denied/unsupported values must be `null`; numeric zero is reserved for an actual returned zero.

The offline test is part of PR CI. It does not connect to Meta and does not prove that any metric is available for a given account, API version, permission set, or media type.


## Owner-export batch validator v1 (JSON only)

`diagnostics/instagram-owner-export-batch.cjs` validates a bounded JSON batch (1–500 observations) before any future import UI or persistence layer. It requires an explicit owner attestation and an owner-controlled Professional-account scope, validates IANA timezone and import/observation timestamps, accepts only `OWNER_EXPORT` observations, delegates each record to the strict metric provenance validator, preserves unavailable values as `null`, and rejects duplicate metric identities or conflicting units within the batch.

This is not proof of account ownership and does not verify the source file. It does not parse CSV, persist data, connect to Meta, store tokens, or fetch Instagram Insights. Duplicate detection is batch-local; cross-import deduplication requires a future durable import ledger.
