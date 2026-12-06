# Durable publication queue foundation (v0.1.6)

This slice implements a D1 execution ledger and internal runner for future approved, account-bound jobs. It is tested with SQLite and mock adapters, not a live publishing system. The existing metadata calendar remains draft-only. No source upload, provider write scopes, activation HTTP route, Cron/Queue trigger or real adapter is enabled.

## Flow
1. Future trusted activation service validates owner approval, immutable plan revision, exact platform/account, provider options/privacy/disclosures, verified source hash, durable unattended grants and temporary source; stages one private object per batch only when necessary. Atomically creates sealed batch + targets + execution_jobs for API destinations, using D1 batch transaction; manual destinations do not get executable jobs. This activation service is NOT implemented here.
2. Migration 0005 binds execution job to sealed batch, API target and exact workspace account/external ID with approved owner and immutable metadata/hash/time; initial state waiting. It deliberately requires staged source for this first due-time path. Provider-native schedule/preparation and provider-only source without R2 are subsequent variants, not supported yet.
3. Future Cron runs UTC, calls recoverExecutionJobs and scans only due jobs in bounded pages. Enqueue job IDs/kind, never video/token; queue delivery is only a wake-up hint, D1 authoritative. Duplicates can only atomically claim one lease. No long-delayed queue message, no direct dispatch from calendar drafts.
4. Injected adapter runner checks current consent/source/account/permission and lease, performs bounded provider call. Dispatch and read-only reconcile are separate. 120-second lease is a starting test value; live upload may need renewable/fenced lease, resumable chunks, provider operation journal and shorter request timeout.
5. If accepted/unknown/timeout or lease expires, transition to reconcile, not waiting. Only an adapter's proven not-sent dispatch gets bounded retry; ambiguous reconciliation never starts a second upload. No first send earlier than due; more than 15 minutes late requires review. Max 5 sends / 32 polls are conservative preview defaults, not provider quotas.
6. Confirmed provider post ID atomically updates execution job and corresponding publish_batch_target via SQL trigger. Per-account remote ID uniqueness. Cleanup helper runs after confirmation and retryCompletedCleanup scans eligible batches; one file removed only after ALL selected API/manual targets confirmed; local originals and remote posts untouched. Cleanup failure remains recoverable and post history retained.
7. A manual target requires authenticated owner attestation in future endpoint, not queue completion. Blocked/failed/late targets retain source. Reschedule/cancel/abandon require a distinct safe workflow with reconciliation and owner approval.

## Release gates
- Real D1 transaction/trigger/foreign-key and concurrent lease tests; source upload quota, multipart/resume/hash and orphan handling.
- Actual provider adapter implementations (YouTube resumable/native publishAt; Facebook/Instagram appropriate upload lifecycle; approved TikTok Business only) and live permission/offline token renewal; verify snapshot/hash, account identity, capability, revocation and provider status immediately before effect. Adapter preflight is a trusted read-only boundary, not implemented verification by the generic runner.
- Real Cron/outbox/Queue binding and consumer, durable operation IDs before irreversible side effects, per-account concurrency, lease renewal and timeout fencing, rate limits/DLQ, observability, audit, manual owner review.
- Native provider pre-scheduling windows separate from due-time runner; publish only at owner-approved time. Do not promise identical wall-clock appearance across platforms.
- Real temporary storage deletion/recovery integration and cancellation/abandonment; no generic public library or short TTL for active jobs.
- Explicit approved staging test before enabling any live publishing.

Current internal helpers are not exported through Worker routes and not reachable from an ordinary plan. CI must test migration constraints, multi-channel due times, role/workspace/account constraints, lease crash, duplicate delivery, retry/reconcile, wrong adapter, late-review and all-target cleanup.
