# Instagram owner-export batch validation contract — 2026-11-30

## Scope

Validate an owner-supplied JSON batch before a future import UI or persistence layer. This layer is offline and pure.

## Required envelope

- \`schema_version\`: exactly \`1.0\`
- \`import_id\`: 8–96 character stable import identifier
- \`imported_at\`: ISO-8601 timestamp with explicit timezone offset or \`Z\`
- \`timezone\`: valid IANA timezone
- \`account_scope\`: exactly \`OWNER_CONTROLLED_PROFESSIONAL_ACCOUNT\`
- \`owner_attested\`: exactly \`true\`
- \`records\`: 1–500 strict metric observations

## Record rules

- Every record is validated by \`createMetricObservation\` and must have \`source_type=OWNER_EXPORT\`.
- Observation retrieval time cannot be later than the batch import time.
- Duplicate identity is \`(source_ref, metric_name, period, since, until)\` within this batch. Repeated identity is rejected; a repeated identity with a different unit is reported as a conflicting unit.
- Unavailable, permission-denied, unsupported, and not-requested metrics retain \`value: null\`; an actual observed zero remains numeric zero.
- Owner-export observed values are MEDIUM confidence at most. The owner attestation does not cryptographically prove account ownership or file authenticity.

## Explicit non-capabilities

- No CSV parsing or automatic Meta export format detection.
- No file persistence, cross-import deduplication, database, or audit ledger.
- No proof that the account is owned by the user or is currently a Professional account.
- No Meta app, OAuth, token, API request, scraping, competitor private analytics, or publishing.

## Future work

Add a separately tested CSV-to-canonical-JSON adapter for documented Meta export formats; preserve original file provenance and timezone. Add durable idempotency only with a reviewed storage boundary and owner-controlled delete/export workflow. Do not add Meta OAuth until app registration, least-privilege permissions, secure server-side token storage, and disconnect/revocation controls are ready.
