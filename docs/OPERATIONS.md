# Operations

Preview setup: Cloudflare Worker + Access + D1, no R2/Queue/FFmpeg or production route required. Local Node 22+, npm install and npm run check; lockfile review remains. See STAGING.md. CI only, no auto deployment. Keep staging and production isolated; no secrets in repository.

## Test gates
- JWT issuer/audience/signature/expiry, workspace isolation, role, exact origin, direct asset route denial.
- Local file picker and video preview; confirm no network byte upload or local persistence. Desktop/iPad/mobile and accessibility testing pending.
- SQLite migrations; sealed destination count, immutable confirmed states, cross-workspace constraints, correct temporary key.
- Cleanup tests: all selected confirmed deletes bytes, unselected not required, accepted/processing/unknown/failed/cancelled/scheduled keeps bytes, manual owner confirmation, idempotent retry after delete failure, no wrong workspace or object. Real D1/storage tests needed before enablement.
- Future real upload: provider format/size checks, bounded streaming/multipart, retries, checksum/ownership, quota, signed fetch where required, queue duplicates, unknown outcome/reconciliation, account revoked, partial success, no duplicate posts.
- Real posting only after owner approval, test account and applicable review. No unsupported provider capabilities.

## Recovery and monitoring
Show per-channel status, confirmed remote IDs, last attempt, cleanup pending/complete, and errors without tokens or signed URLs. Unknown result -> reconcile, never retry blindly. Delete failure -> leave deleting state and retry idempotently; retain history. Monitor age of pending and deleting batches, temporary bytes and quotas; alerts before capacity. Do not apply unconditional short lifecycle expiry to active/scheduled/failed jobs. Implement explicit owner abandonment/orphan reconciliation and policy before enabling staged uploads. Never remove local files or remote posts.

## Cost
Initial setup avoids permanent media charges and video processing service. If temp storage is necessary, minimize GB-hours/requests; cap bytes and pending jobs, add cleanup/recovery and monitor before upload. Platform credentials and quotas remain separate. Verify current prices/limits when provisioning.
