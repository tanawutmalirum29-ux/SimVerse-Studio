# Architecture — publish-first, no media library

Decision: manual source file selection, temporary-only media when required. Keep Creator independent. React/TypeScript/Vite + Cloudflare Worker; D1 stores identities, configuration, post/target states and metrics, not video bytes. Access + D1 sufficient for current preview. R2/Queue/Cron/social app secrets are NOT required to open preview; provision only for real feature needs.

```mermaid
flowchart TD
 U[User downloads from SimVerse] --> B[Browser file picker / local preview]
 B --> A[Private authenticated Worker]
 A --> D[(D1 post metadata)]
 A --> P[Provider adapters: native upload where possible]
 A -. if necessary .-> T[(Private temporary object)]
 T --> P
 P --> Y[Selected social channels]
 Y --> R[Verified status or owner manual confirmation]
 R --> D
 D --> C{Every selected destination confirmed?}
 C -->|yes| X[Delete temporary bytes, keep post history]
 C -->|no| H[Retain for retry / review]
```

## Publishing
1. Validate file/metadata and selected account capability; owner approves immutable snapshot of destinations. Do not transmit before approval.
2. Prefer provider-native sessions/direct streaming when compatible. If needed stage private temporary bytes per batch under server-generated pending/workspace/batch/source.mp4. Never provide general list/download or long-lived public link. Short-lived narrowly scoped provider fetch URL only when required. No variant copies or central asset ID.
3. Store durable job/intent ID, provider upload/session ID, quota, lease and attempt before side effect. Queue contains IDs only; check auth/grant and approval again at execution.
4. Provider accepted/uploaded/processing/scheduled does NOT equal posted. Confirm remote post ID and publication status; timeout -> read-only reconciliation. Manual completion must be explicit authenticated owner attestation; record it separately.
5. Seal destination set (one target per platform in initial model); cannot add/remove or regress confirmed destinations. Count selected targets only; partial results retained.
6. cleanupCompletedBatch atomically checks sealed batch, correct tenant/key, expected destination count and every confirmed result. Calls idempotent delete on private temporary object, then clears its key and records deletion timestamp. Crash after delete is safe to retry; keep history and remote IDs.
7. Future executor invokes cleanup after completion, and cron retries deleting state. The helper and migration are tested in SQLite/mock storage; no upload executor or cron is wired in preview.
8. Failure/unconfirmed/manual pending keeps bytes; explicit abandonment/cancel/expiry and orphan recovery require a separate owner-visible workflow and tests before staging upload. No unconditional time-based deletion of active jobs.

## Scheduling
Provider-native schedule where valid, else durable due-time worker; if provider still needs original at due time, temporary bytes must remain accessible until confirmed. No schedule while missing source/permissions. UTC + Asia/Bangkok. Do not require R2 unless asynchronous/provider-fetch path needs it. No live publish until scope, privacy, quotas, auth and all release gates tested.

## Security and deployment
Same-origin Access JWT and D1 membership; exact Origin on mutations; no public static route bypass. Separate staging credentials/resources. No public media bucket. Direct origin protected. Future private temp binding with dedicated prefix and short-lived fetch, per-workspace quota, lifecycle cleanup only for proven abandoned/orphan data. No social credentials or data in Git. Separate provider adapters and policy gates.

## Multi-channel calendar and durable dispatch
See [SCHEDULING.md](SCHEDULING.md). Draft plans persist separate from active publish_batches; one local/UTC date per selected platform, optional shared input. Long-term schedule is D1, not a delayed Queue message (24h max). Cron scans verified approved due targets and native preparation windows; transactional outbox, stable IDs and leases; no live activation in preview. Never treat a metadata plan or read-only OAuth as a scheduled publication.
