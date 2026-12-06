# Data model

D1 stores metadata only. Initial 0001_foundation.sql is retained unchanged to avoid modifying a possibly applied migration. Its original assets, variants, drafts, targets and associated job tables are legacy draft design, unused by the new workflow. No runtime library endpoints. Do not drop existing tables/data automatically; review actual migration/application history first.

0002_transient_publish.sql is the new publish-first schema (not applied remotely yet):
- publish_batches: workspace, expected destinations (1–4, one per platform), sealed timestamp, optional deterministic temporary key, media state none/staged/deleting/deleted, deleted_at. No video blob.
- publish_batch_targets: selected platform, API/manual mode, per-target state, remote post ID, confirmed timestamp, manual owner attestation. Composite FK scopes workspace. Sealed snapshot rejects destination changes; confirmed states immutable. Keep post history after cleanup.
- Existing workspaces/members/accounts/account_grants/metric_snapshots/audit_events remain intended for auth/accounts/analytics as appropriate.

## Cleanup
Only a sealed batch with exactly its expected destinations, all api_confirmed with remote ID or manual_confirmed with owner attestation, is eligible. Claim state deleting with one atomic SQL statement scoped by workspace and key. Delete only pending/workspace/batch/source.mp4, then set deleted and clear key. Failed delete or DB write -> retry_required; deleting idempotent; no recreation or upload after seal. No automatic deletion from local device or platform. Data access and manual confirmation must be authenticated and authorized by future executor. No API for staging/sealing/confirming exists in preview.

## Remaining migrations
Add immutable post metadata/approval, provider account link, upload session and job/outbox/lease, audit/notification, quota and abandonment/orphan records as implementation requires. No library table or asset search. Validate on D1 staging; tests use local SQLite. Never overwrite applied migrations.

## Migration 0004
publication_plans stores validated metadata-only JSON, revision, earliest planned timestamp, workspace, creator and timestamps. No file contents, grants, approved state or executable queue. Future activation creates an immutable account-bound publish batch and jobs in separate migrations; never dispatch directly from plans. See SCHEDULING.md.

## Migration 0005
execution_jobs is a separate durable account-bound ledger for sealed staged batches with API targets. Immutable approved metadata/source hash and due time, lease fencing, attempts and remote operation/post IDs, atomic target state sync and due/expired indexes. It does not reference editable publication_plans or create jobs automatically. See EXECUTION-QUEUE.md.
