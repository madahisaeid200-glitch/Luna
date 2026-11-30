# LUNA deterministic creative preflight — 2026-11-30

## Purpose

The first offline analyzer component evaluates a structured episode brief before production. It is intentionally deterministic and does not call a language model, Instagram, external API, or media provider.

## Input contract

Required:
- `title`, `premise`, `hook`, `ending`
- `duration_seconds` (integer, 10–900)
- `format` (`reel`, `short`, or `episode`)
- `scenes` (2–20 records, each with a non-empty summary and positive integer seconds)

Optional:
- `characters` (string array)
- `visual_notes` (text)
- `identity_lock_confirmed` (boolean editorial assertion only)

The scene durations must reconcile with the episode duration within a tolerance of the greater of three seconds or ten percent. Unknown fields and malformed records are rejected.

## Output

The analyzer returns weighted heuristic scores for hook, story, pacing, ending, scene progression, and visual-plan specificity. It also returns machine-readable findings, revision suggestions, total scene time, and an evidence-scope label.

The score is a deterministic checklist score, not a prediction of reach, retention, virality, audience response, or revenue. A strong score does not prove a script will perform well.

## Character identity safeguard

If `identity_lock_confirmed` is not true, the report marks production readiness as blocked pending identity approval. This boolean is not a trusted authorization, does not modify the canonical reference registry, and cannot override the Worker-side generation gate. Even a true value never sets `generation_authorized` to true.

## Explicit non-capabilities

- No automatic story rewrite or modification.
- No Instagram metric ingestion or performance prediction.
- No model call, network request, storage write, image/video generation, provider failover, or quota consumption.
- No replacement for human editorial review or the separately enforced canonical character reference and budget authorization gates.

## Test coverage

Offline tests cover valid briefs, weighted score output, missing identity approval, duration mismatch, invalid scene records, strict field types, unknown fields, unsupported formats, and the non-authorizing result contract.
