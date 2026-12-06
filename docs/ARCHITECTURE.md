# Architecture

Decision date: 2026-12-06. ใช้ React + TypeScript + Vite และ Cloudflare เพื่อลดการดูแลระบบ โดยแยก deployment จาก SimVerse Creator. ทุก service ต่อไปนี้คือแผน ไม่ได้ provision จาก commit นี้

```mermaid
flowchart TD
  C[SimVerse Creator] -->|signed transfer / local file| U[Private Studio UI]
  U -->|same origin HTTPS| A[Authenticated Worker API]
  A --> D[(D1 metadata)]
  U -->|short-lived signed multipart upload| R[(Private R2)]
  A --> Q[Queues: IDs only]
  S[Cron scheduler / outbox] --> Q
  Q --> J[Leased job runner]
  J --> P[Reviewed platform adapters]
  P --> Y[YouTube]
  P --> M[Facebook / Instagram]
  P --> T[TikTok Business only if approved]
  W[Verified webhooks / polling] --> J
  Q --> F[Isolated media worker / FFmpeg]
  F --> R
  J --> D
```

## Boundaries
- dashboard: view model, forms, local validation, never provider secrets; server authoritative
- Worker API: auth/session, workspace scope, CSRF, rate limit, validation, metadata CRUD, multipart sign/complete
- core: platform capability gates, publish states, validation, idempotency; pure code tested independently
- adapters: provider-specific scopes, refresh, media constraints, upload lifecycle, error mapping, rate-limit, analytics/comments/messages. No common API assumption; capability discovery per account
- D1: metadata, snapshots, targets, leases, attempts, audit, durable outbox; not media blobs
- R2: private original/variants, thumbnails, signed access TTL; no public bucket
- Queues: references only; at-least-once delivery, dead-letter queue, bounded retries
- Cron: select due targets in UTC, atomic state+outbox write, claim lease, enqueue dedup; poll recovery jobs; scheduler is not an exact-to-second guarantee
- Media worker: isolated FFmpeg/container for heavyweight encoding, no arbitrary URL fetch, resource/time/codec limits. Browser processing for light trim only
- Durable Objects optional for account-wide serialization/token refresh and quota coordination when DB lease alone insufficient
- Secrets stored as runtime bindings; OAuth grant tokens encrypted with key version; isolated staging/production credentials

## Publishing sequence
1. Upload original to private R2; validate final size, content type, checksum server-side (do not trust client hash), mark ready.
2. Generate variant or use eligible original; snapshot provider metadata, account ID, asset version, content disclosure/visibility, planned time and owner approval.
3. Persist target + intent key + outbox atomically. Editing after approval invalidates previous snapshot and approval; avoid concurrent publishing.
4. Scheduler leases due target using CAS/version; consumer verifies grant, approval hash, lease and quota again before side effect.
5. Persist attempt and any provider upload/session ID; only send once per intent. Persist accepted operation ID immediately; if timeout/lost response, mark reconcile.
6. Poll verified remote status or signed webhook. Only mark published with confirmed remote post ID. Retry only when upstream confirms not created or request definitely never sent.
7. Notify per target; keep partial successes; never re-upload already successful channels.

## Scheduling semantics
YouTube native publishAt where valid; other channels use server-managed due-time tasks or provider native scheduling where available and permitted. Re-check before posting. TikTok manual when unapproved. Store UTC plus displayed timezone; late-job policy: show delay and require review for configurable stale approvals. Cancel only before irreversible side effect; uncertain cancel is reconcile, not success.

## Deployment
Separate staging/prod Worker, R2, D1, queue/DLQ, app credentials and domains; no production routes in foundation. Cloudflare Access (or equivalent identity) AND verified server-side membership. Verify direct origin is protected. No deployment until auth+review gates. See OPERATIONS.

## Scalability
Pagination/cursor sync; provider-specific rate limits; retry after bounded jitter; cache non-sensitive data with provenance and refresh rules; no arbitrary 3rd-party data retention. Media lifecycle rules and budget alerts. Start small and measure before adding services.
