# LUNA Project Memory & Continuity Protocol

Protocol ID: LUNA-MEM-001  
Version: 1.0  
Effective: 2026-12-21  
Purpose: stop context loss, repeated investigations, stale assumptions and unsupported progress claims.

## 1. One authoritative record
The repository is the durable source of truth. Chat memory is a convenience index, not the canonical project database.

- Current project state and next action: PROJECT_LEDGER.md
- Team names, personas, ownership and boundaries: docs/TEAM_ROSTER.md
- Decisions and superseded choices: docs/DECISIONS.md
- Character and media identity lineage: docs/ASSET_REGISTRY.md
- Bugs, root causes, fixes and regression prevention: docs/ISSUES_AND_LEARNINGS.md
- Backup and restore design/evidence: docs/BACKUP_RESTORE_SPEC.md and recovery records
- Every work session: docs/SESSION_LOG/YYYY-MM-DD.md
- Technical architecture and operating rules: docs/PROJECT_SYSTEM_PLAYBOOK.md

If a fact is not recorded with evidence, mark it UNKNOWN/UNVERIFIED. Do not reconstruct it from memory as if confirmed.

## 2. Mandatory start-of-session routine
Before answering a LUNA continuation request or making a project change:
1. Read the latest Project Ledger checkpoint and latest session log.
2. Inspect current GitHub default branch, open PRs and relevant CI status.
3. Compare current repository state with the last recorded checkpoint.
4. Identify completed tasks, known blockers and the exact next action.
5. Do not repeat a prior investigation unless new evidence, changed code or a failing test requires it.
6. Assign Owner, Reviewer and Decision Owner using the Team Roster.
7. Report only material findings that change the user's decision or project status.

If a source cannot be accessed, state exactly which source is unavailable and do not claim a complete audit.

## 3. Mandatory end-of-session routine
Before stopping a work session:
1. Record date, branch, starting and ending commit, and files changed.
2. Record work actually performed, not intended work.
3. Record tests with exact outcomes and evidence links.
4. Record any costs or provider quota consumed; if none, write ZERO.
5. Update the Project Ledger with current state, blockers and one next action.
6. Update the appropriate Decision, Asset, Issue and Team records.
7. Add a dated session log.
8. Verify records are committed and retrievable from GitHub.
9. In the user-facing report, distinguish committed, tested, merged, deployed and visually verified. These are different states.

A session is not closed while the next action is vague or missing.

## 4. Task record schema
Every non-trivial task must record:
- Task ID
- Goal and acceptance criteria
- Owner
- Independent reviewer
- Decision owner
- Starting commit / input asset IDs
- Dependencies and cost ceiling
- Status: BACKLOG, READY, IN_PROGRESS, BLOCKED, REVIEW, VERIFIED, RELEASED, REJECTED
- Evidence: commit, test run, artifact hash, screenshot/video inspection or approval
- Result and next action

No task may be called VERIFIED without evidence matching its acceptance criteria.

## 5. Asset and character identity rules
- Every character reference and generated asset has a stable ID, version, SHA-256 where possible, provenance, creation date and status.
- Canonical LUNA/LEO identity requires explicit user approval of exact asset IDs/versions.
- Candidate, rejected, superseded or uncertain images must never be silently used as canonical references.
- Never delete inconsistent or rejected assets as a first step. Quarantine them and preserve lineage unless the user explicitly authorizes deletion.
- Every image/video generation request records exact character pack version/hash used.
- A change in model/provider must not change the character identity pack.
- If the exact canonical reference is missing, generation is blocked; do not fabricate a replacement.

## 6. Technical and release gates
- Work in a focused branch and use a reviewable PR.
- Never make production changes directly on main for routine development.
- CI success is not proof of security, integration or visual quality.
- Before a provider request, verify server-side authorization, cost flag, quota and QA status.
- Default paid-provider execution OFF. No paid plan, credit purchase or upgrade without explicit user approval.
- Do not use production credentials in tests or commit secrets.
- No merge/deploy of sensitive changes without independent review and required tests.
- No destructive storage test on production.
- A video is not accepted until actual media is decoded and visually inspected for identity, anatomy, motion, lighting, continuity, audio and encoding.

## 7. CTO-OPS incident and repair loop
AXEL (CTO-OPS) owns the cross-stack incident process:
1. Intake: create an issue with exact symptom and impact.
2. Reproduce: identify commit, environment, request, asset and logs.
3. Root cause: distinguish confirmed cause from hypothesis.
4. Plan: smallest isolated repair, risk, rollback and tests.
5. Patch: implement in a sandbox branch.
6. Verify: run targeted and regression tests; independent reviewer checks.
7. Close: update issue register and technical casebook with prevention rule.
8. Resume: update ledger and assign the next action.

Do not reopen or repeat a closed investigation unless a regression or new evidence appears. Link the earlier case.

## 8. Automation truthfulness
A role name is not an autonomous agent. A scheduled workflow is not an agent unless it has an actual execution path, permissions, logs and outputs. No background work may be claimed unless a scheduler or agent is configured and its run evidence is available.

Automation rollout must track trigger/schedule, exact tool/runtime, permitted scopes, secret handling, logs and failure notification, approval boundaries, kill switch and verified test run.

## 9. User interaction rule
Do not ask the user to repeat facts already in the ledger, asset registry, decision register or available prior context. Ask only when a missing fact is essential and cannot be recovered.

The user should be asked only for decisions that genuinely require owner approval, especially exact canonical character image approval, irreversible deletion, paid usage/credit purchase, production release/sensitive deployment, or material change in project direction.

Everything else should be investigated and executed by the assigned role within authorized boundaries.

## 10. Project acceptance metrics
The project is progressing only when at least one measurable product or reliability outcome changes:
- a canonical identity is approved and versioned
- a real video is generated and visually passes defined criteria
- a blocked generation route is demonstrably fail-closed
- backup and restore are verified on a second device
- a real defect is fixed with regression evidence
- a production workflow is repeatable with measured cost and quality

Documentation and green CI are necessary controls, not substitutes for product output.
