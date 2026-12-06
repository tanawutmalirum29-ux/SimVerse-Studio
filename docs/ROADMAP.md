# Roadmap — simplified publish-first workflow

Owner decision: no central clip library, no Creator integration, no video editing service. Manual MP4 selection; transient file only if necessary; delete after all selected channels confirm. Do not enable upload until deletion/recovery paths are integrated. Each milestone requires passing CI and documented limits.

## M0 — Private preview (v0.1.2)
- [x] Architecture, platform constraints, Thai dashboard, JWT Access + D1 membership, exact origin, disabled provider APIs
- [x] Remove library UI/import/download routes, required R2 binding, automatic Creator transfer and media processing plan
- [x] Local file picker, video preview, chosen platforms, draft title/caption; no network upload
- [x] New transient batch migration + tested internal cleanup building block
- [ ] Reviewed lockfile, npm ci, dependency/security review
- [x] v0.1.7 isolated public UI preview configuration (workers.dev) with per-tab local plans, no real backend; browser regression tests configured
- [ ] Verify public Cloudflare deployment URL and real device Safari; provision protected staging Access + D1, verify live auth/static/domain, real device tests
- Exit: private preview works with no R2 or social credentials; tests pass, no accidental uploads.

## M1 — Publication engine + YouTube (v0.2)
- [x] v0.1.8 short-form-first composition: 90s cap/local media inspection, Shorts/Reels defaults, per-platform title/caption/hashtags/YouTube keyword tags, exact previews and shared validation; see SHORT-CONTENT.md
- [ ] Reinspect actual uploaded bytes and verify provider media/metadata/permissions at activation; do not trust advisory browser metadata
- [x] v0.1.4 durable metadata-only multi-platform calendar: shared/independent Thai dates, format and per-channel text, revisioned edit/delete, pure dispatch guard and documented native vs due-time strategies
- [ ] Activation bridge: approved immutable account-bound snapshot, source verification, durable unattended grants, outbox and live Cron/Queue; see SCHEDULING.md
- [x] v0.1.3 read-only YouTube OAuth code: owner consent, PKCE/state, encrypted short-lived token, verified channel, local unlink + best-effort revoke, mocked tests
- [ ] Live Google OAuth/Access setup and scope review; retention, rate limits, token rotation; offline/refresh handling and incremental upload permission before actual publishing
- [x] v0.1.6 internal durable due-time execution ledger, account-bound immutable snapshot fields, atomic claims/leases, bounded retry, reconciliation, target confirmation and cleanup hooks (SQLite/mock tests; not a live scheduler)
- [ ] Trusted activation bridge + real source/grant verification, D1 transactional outbox and actual Cron/Queue/adapter wiring; native upload and scheduling
- [ ] Temporary source only when necessary; bounded upload/session, checksum, size/quota, private scoped access, no generic library
- [ ] Confirmed provider result with remote ID; safe status/reconcile, no duplicate, scheduled work as supported
- [ ] Wire cleanupCompletedBatch after all selected confirmed + scheduled retry for deleting state; manual completion endpoint owner-only
- [ ] Explicit abandon/cancel, safe orphan recovery and retention policy, notifications; no premature deletion of failed/unknown jobs
- Exit: authorized test upload verified; actual temp object disappears after all selected complete; partial failure retains bytes; no original or social post deleted; real storage and D1 tests where used.

## M2 — Facebook + Instagram (v0.3)
- [ ] Meta app, reviewed Page/Instagram scopes, eligible accounts, native or private temporary provider ingest
- [ ] Reels/publish/status, per-platform validation, processing, webhooks, scheduling/reconcile
- [ ] Three selected channels test partial success, retries, cleanup after last confirmation
- [ ] Comments, permitted messages, Insights
- Exit: provider-confirmed post IDs, no duplicate after timeout, verified cleanup, no unsupported action.

## M3 — TikTok (v0.4)
- [ ] Manual fallback from local original; editable caption/hashtags, official app, explicit owner confirmation distinct from API
- [ ] Evaluate approved Accounts API for Business; only enable if permitted; internal Direct Post disabled
- [ ] Test selected TikTok pending/manual-confirmed; hold temp bytes until owner attests or approved API confirms
- Exit: no unsupported auto-post and no early deletion.

## M4 — Analytics/inbox/AI (v0.5)
- [ ] Per-channel metrics and freshness, comments, permitted Meta messages and revenue
- [x] v0.1.9 local template-based caption/title/hashtag helper and manual text handoff; clone draft metadata without source or date (no AI API)
- [ ] AI caption/title/hashtag ideas with explicit opt-in and server-side policy validation; no video editor or third-party viewer data by default
- [ ] Alerts and history; keep only policy-permitted metadata; retention and revocation

## M5 — Production (v1.0)
- [ ] Live Access/security and tenant review, lockfile, backup/restore, quota, monitoring, rollback, cleanup drill
- [ ] App approval per capability; separate credentials; explicit consent; device testing
- [ ] Verify actual deployment and post/cleanup status; no permanent video library.

No actual live API connections, Cloudflare provisioning or publication in this preview. Calendar plans are not active scheduled jobs. No reintroduction of library/variants/FFmpeg without owner request.
