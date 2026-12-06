# Operations & test strategy

## Environments / deployment
Local: npm install (initial scaffold), npm run dev, npm run check. Generate and commit lockfile after dependency verification; CI npm ci thereafter. Staging: separate Worker, R2 bucket, D1 DB, Queue and DLQ, optional media worker; only approved test account or mock providers. Add bindings via reviewed wrangler config and secrets through dashboard/CLI. Keep workers.dev and preview disabled until secure routing; protect custom domain and all direct origin paths; verify auth before adding sensitive data. Production: manual release gate, separate credentials, explicit provider feature flags, approved use-case scopes and rollback. No deployment from foundation CI.

## Test matrix
| Layer | Coverage |
|---|---|
| unit | capability denial, transitions, intent key, validation, time conversion, backoff and error taxonomy |
| DB | migrations, FK/uniqueness, tenant isolation, lease fencing, outbox consistency, backup restore |
| API | auth JWT/session, CSRF, OAuth state/replay, validation, rate limit, idempotency, signed upload |
| adapters | fixture-based upload/status/refresh, timeout after remote acceptance, quota, revoke, pagination; no actual provider requests from CI |
| queue | duplicate delivery, crash after remote call, restart, DLQ, retry cap, outbox recovery, cancel race |
| webhook | valid/invalid signature, replay, out-of-order events, unknown account |
| E2E | import/preview/approve/schedule, manual TikTok, partial success, mobile/iPad landscape, keyboard/accessibility, errors and stale metrics |
| live smoke | explicitly approved sandbox/test content, no automatic public posts; verify external ID/status and feature flags |

## Monitoring
Record correlation ID, workspace opaque ID, target/attempt ID, state, duration, sanitized error code, provider rate-limit metadata; never raw tokens/PII. Metrics: queue lag, due-to-start delay, publish confirmations, reconcile count/age, duplicate suppression, OAuth refresh errors, storage usage, media job resource usage, provider quota. Alert for DLQ, permission revocation, stuck processing, unusual publishing, cost. Set actual SLOs after staging measurements (initial target scheduler p95 within 2 minutes when provider available; not a guarantee).

## Recovery
- Unknown remote outcome: stop retries, inspect status via permitted API, mark confirmed or require operator review; do not resubmit blindly.
- Provider outage: pause adapter, keep drafts/queue, backoff, notify; resume with freshness/approval validation.
- Expired credentials: block queue, ask owner to reauthorize; do not retry forever.
- DLQ: inspect sanitized metadata, recover only with verified side-effect status; preserve attempt history.
- Data incident: disable write flags, revoke/rotate keys, review logs, restore verified backup, follow notification obligations.
- Deploy rollback: disable publishing, preserve DB/outbox and remote IDs, deploy compatible previous commit or forward fix, validate reconciliation before resuming.

## Cost and capacity
Start with Cloudflare usage-based services; estimate R2 stored GB-month, write/read requests, queue operations, Worker CPU, D1 rows, container encode minutes, AI usage. Pricing/limits must be verified on deployment day; no cost guarantees in repo. Cap asset size/count and AI/monthly compute, cleanup aborted multipart/expired variants, track storage budget, alert before limits. Never put large video bytes into queue or D1.

References: https://developers.cloudflare.com/workers/ ; https://developers.cloudflare.com/r2/ ; https://developers.cloudflare.com/d1/ ; https://developers.cloudflare.com/queues/ ; https://developers.cloudflare.com/workers/configuration/cron-triggers/
