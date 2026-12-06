# Multi-platform scheduled publication — design and preview

Decision from owner: upload owned MP4 from device, publish selected platforms together or at independent dates; stockpile days/weeks of content and close iPad after durable activation. No central permanent library. v0.1.4 implements editable D1 metadata plans and calendar ONLY. No video bytes are sent, no provider posting, cron trigger, queue or activation is enabled. A date in a draft is never consent or evidence of a scheduled remote post.

## Creator flow
1. Select MP4 optionally for local preview. Enter plan name, select one or all four destinations, type title/caption separately, choose native format and one shared date or separate date/time in Asia/Bangkok. Blank means not yet scheduled (not publish now).
2. Save the plan to D1. Multiple clips are independent. Reload or close browser and metadata remains. Calendar shows one entry per destination; edit/reschedule or remove metadata using revision check. Past plans are marked overdue, never silently posted. One account per platform for current workspace, no remote account binding yet.
3. Future activation: select file again if not already available, review per-provider metadata/privacy/disclosures/account IDs, validate file and scopes, owner explicitly approves immutable revision + source hash + exact UTC targets. Only after durable source and verified permissions show "scheduled". Never promote draft-only on arrival of date.
4. When real publishing ready, support "publish now" via explicit owner-approved command, or date selection. In scheduled cases, use native scheduling or due-time tasks. Close browser after server confirms durable activation, not after metadata save. Do not promise exact simultaneous appearance: provider processing/quotas can delay.
5. Keep per-target history and links. No permanent video library. If a private temporary object is needed for multiple destinations/retries/remote fetch or long future scheduling, retain one source per approved batch until ALL selected destinations are confirmed; then cleanup and retain metadata. If only provider-native sessions are used, no R2 required for that workflow. Native scheduled/accepted is not yet published. Manual TikTok requires owner attestation. Partial/unknown retains source, explicit abandon and orphan policy required.

## Provider adapter contracts (checked 2026-12-06; revalidate live before release)
| Platform | Account and metadata | Schedule/upload | Confirmation / recovery |
|---|---|---|---|
| YouTube | Google OAuth, verified channel, title/description/tags/category, privacy, made-for-kids, synthetic media disclosure where required; Shorts is a format intent, not a separate upload endpoint | Resumable videos.insert; native status.publishAt only private never-published, future ISO time; past time must be rejected | persist video/upload session IDs; verify processing and public publication at intended time; preserve unrelated status fields on update |
| Facebook Page | Page access token and approved Page tasks; Page Video or Reels distinct; title/caption and eligible video specs | Graph Page Videos scheduled_publish_time, documented 10 min to 6 months for that edge; Page VideoReels supports START/FINISH, video_state SCHEDULED and scheduled_publish_time in v27.0; verify endpoint-specific window before native use | persist video_id, upload session and post_id, confirm processing and actual publication; native acceptance is not success |
| Instagram | Professional account, Instagram Login or approved Facebook Login (do not mix), Reels caption and optional provider-supported cover/settings | create media container near due time, poll ready, POST media_publish with creation_id; avoid creating containers far ahead; use eligible upload mode/private signed fetch source | store container + returned media ID; verify actual published item and permalink; recreate expired container only when prior publication disproved |
| TikTok | approved Accounts API for Business, verified owned account, available privacy/disclosures/interactions, music rights | Business adapter due-time only after verified permission; never assume native schedule endpoint. Internal-only Direct Post disallowed; default manual reminder and local original | confirm provider status/post ID or explicit owner-attested manual completion; no browser bot, no download from TikTok |

The 365-day planning horizon and text caps are Studio preview guardrails, not guaranteed platform API limits. Real formats/durations/size/codec/aspect ratio/quota/options must be validated per adapter at activation and execution. Shared title/caption can be copied to selected targets in one action; each remains editable separately. No automatic cropping/transcoding or extra media library.

Official sources:
- https://developers.google.com/youtube/data/reference/rest/v3/videos
- https://developers.facebook.com/docs/graph-api/reference/page/videos
- https://developers.facebook.com/docs/graph-api/reference/page/video_reels
- https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user/media_publish/
- https://developers.facebook.com/docs/instagram-platform/
- https://developers.tiktok.com/docs/en/content-sharing-guidelines
- https://business-api.tiktok.com/portal/docs/accounts-api-overview/v1.3

## Durable execution architecture (next milestone; not deployed)
D1 is authoritative for future dates (UTC). Queues delay is limited to 24h, so do NOT enqueue a 30-day delay. A Cron scheduled handler runs in UTC (planned every minute) and scans indexed due jobs and bounded native-preparation jobs, only for approved active batches. D1 transactional outbox + CAS/lease/version atomically claim; enqueue IDs, not bytes or credentials. Consumers verify workspace/account snapshot, permission, credential lifetime, source, schedule revision, lease and quota. At-least-once delivery requires stable intent key; duplicate messages cannot create duplicate posts. Persist upstream IDs before irreversible transitions; unknown -> reconcile, never blind retry. Use per-account concurrency/rate limits, backoff/DLQ; if overdue beyond explicit grace (initial proposal 15 minutes), require owner review rather than automatic late release. Native preparation lead/window derived from verified provider capability; persisted native-scheduled/processing/unknown states must reconcile instead of dispatching again; do not use pure decideDispatch as complete executor. Near due time for IG/TikTok do bounded preparation while keeping actual publish at or after consented time. Verify UTC/Bangkok conversions and clock. Token renewal/offline consent must be implemented and tested for unattended operation; short-lived read-only YouTube grant cannot publish. Add notifications for unavailable account, late job, failed/unknown post and cleanup. Separate manual reminders from confirmed publish. Plan amendments after activation require explicit revoke/reschedule of native remote job, reconciliation and a new approved snapshot; never mutate active job via preview API.

References:
- https://developers.cloudflare.com/workers/configuration/cron-triggers/
- https://developers.cloudflare.com/queues/configuration/batching-retries/
- https://developers.cloudflare.com/queues/reference/delivery-guarantees/

## Implemented
Migration 0004 publication_plans: one atomic editable JSON snapshot with validated unique targets, local time + UTC, earliest planned date index, tenant/role, revisions and idempotent create ID. GET/POST /api/v1/plans, PATCH/DELETE /api/v1/plans/:id with If-Match revision. No account token, source object or active job can be set by these endpoints. Pagination by created time/id. UI shows calendar by date across loaded plans, same/separate dates, format/metadata overrides, edit/delete with explicit confirmation. UTC+7 fixed timezone for this Thailand-only preview; device local zone does not affect parsing. Tests cover invalid dates, duplicate targets, concurrent revision, replay, tenant and role boundaries, draft-to-dispatch guard.

## Required next
Real source intake, one temporary R2 object per approved batch when necessary, quota and recovery, durable account IDs and per-target approval/metadata fields in new migrations, provider-native upload and scheduling, outbox/leases, Cron/Queue handlers, retry/reconcile/cancel, manual confirm, cleanup invocation and crash recovery, policy-approved real account tests. Do not enable Cron or publish until all gates pass. No real platform posting in this PR.

## v0.1.6 execution ledger
See [EXECUTION-QUEUE.md](EXECUTION-QUEUE.md). Migration 0005 and internal runner implement due-time claims, lease recovery, bounded not-sent retry, read-only reconciliation, confirmation-to-target sync and cleanup hooks. There is still no active job creation endpoint, live Cron/Queue, provider write adapter or source upload. Native preparation is a separate future path.

## Short-form-first v0.1.8
The calendar stores optional client-reported sourceInfo, separate per-target hashtags and YouTube keyword tags. See SHORT-CONTENT.md. These do not authorize publication or prove the bytes exist; future activation must revalidate actual media and final per-platform text. No permanent library.
