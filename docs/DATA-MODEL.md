# Data model & consistency

Migration 0001 is a draft foundation; test in local/staging before applying. Every tenant-owned record is scoped by workspace_id, every API query rechecks membership. SQL composite FKs protect common cross-workspace relationships but do not replace application authorization. IDs are random opaque strings, timestamps UTC ISO-8601, all tables have explicit retention and access policy before production.

| Entity | Purpose |
|---|---|
| workspaces, members | ownership and roles; timezone |
| accounts, account_grants | platform identity, connection, encrypted token envelope, scopes and expiry |
| assets, variants | immutable original, verified checksum, R2 key, transform specification |
| drafts, targets | editing + per-account publication with approved immutable snapshot and remote IDs |
| jobs, job_attempts | stable intent key, lease/version, next attempt, sanitized result |
| webhook_receipts | signature-verified replay dedup |
| metric_snapshots | provider/account/object, metric name, unit, window, definition version, observation time |
| audit_events | actor, action, resource, request ID, timestamp, sanitized detail |

Next migrations: upload_sessions + verified parts; transactional outbox; provider capability approval evidence; notifications; comment/conversation cache with retention; AI/media jobs; per-provider usage quotas. Do not add these as production features until use case and data policy confirmed.

## State machine
draft -> approved -> scheduled or queued -> uploading -> processing -> published. Unknown -> reconcile -> confirmed status or retry_wait only when known not posted. blocked -> reapproval after scope/validation fix. manual_required is not published; remote verification required. cancelled/failed/published terminal; deliberate repost creates new target/intent, not a retry. Editing approved content invalidates approval. Never let UI directly mutate state.

## Atomicity
Use D1 transaction/batch or appropriate atomic CAS for related writes; implement durable outbox in next migration to bridge DB/queue; consumer uses conditional claim with lease_version and verifies before remote side effect. Never hold SQL transaction across a network call. Record provider operation before continuing wherever API allows; if response lost before persisting ID, reconcile via approved metadata/session/status or mark operator review. Exactly-once delivery is not assumed. Unique(workspace,target) job and stable key dedup; do not use attempt ID as intent ID.

## Migration procedure
Test on empty + representative old staging DB, check foreign_keys and constraints, back up, deploy compatible code/migration in order, avoid destructive rollback (forward fix or restore after explicit review), never edit already applied migration. CI needs schema tests and concurrency tests before production.
