# Platform integration & policy register

Checked official docs 2026-12-06. This is an implementation plan, not evidence that SimVerse owns/has approved scopes. Recheck docs, API version, account types, app review and console quotas before each production release. Status must be per capability, not just connected/disconnected.

## YouTube
- Google Cloud project, YouTube Data API v3 + YouTube Analytics API, OAuth consent screen. OAuth redirect exact match, state/PKCE as supported, request least privilege progressively.
- Scope candidates: youtube.readonly for reads, youtube.upload for uploads, youtube.force-ssl or appropriate write scope for comments/update, yt-analytics.readonly, yt-analytics-monetary.readonly for eligible authorized monetary reports. Confirm per endpoint.
- Upload via videos.insert resumable; explicitly select privacy (never rely on default public), audience/made-for-kids and required disclosures. Persist resumable session. videos.list for remote processing/state; publishAt only private never-published video; validate future time.
- Current docs say unverified projects no longer restrict uploads to private by default; OAuth verification/compliance and quota remain separate. Dedicated default quota 100 uploads/day and 100 searches/day, 10,000 units/day for other endpoints; console is authoritative.
- Comments via commentThreads/comments; analytics and revenue only when available. Respect API policies on storage/refresh/deletion and cross-platform analytics; do not calculate composite metrics with YouTube data or send viewer data to AI by default.
- Sources: https://developers.google.com/youtube/v3/docs/videos/insert ; https://developers.google.com/youtube/v3/docs/videos ; https://developers.google.com/youtube/data/guides/quota_and_compliance_audits ; https://developers.google.com/youtube/analytics ; https://developers.google.com/youtube/terms/developer-policies

## Facebook Page
- Meta App + Facebook Login; enumerate Pages user is authorized to manage and obtain Page access token. No personal-profile publishing. Verify Page tasks and standard/advanced access, business verification if required.
- Candidate permissions: pages_show_list, pages_read_engagement, pages_manage_posts, pages_manage_engagement, pages_read_user_content, read_insights, pages_messaging, pages_manage_metadata; validate actual endpoints, access level and review before enabling each.
- Reels use dedicated Page VideoReels edge and upload/start/finish/status lifecycle; normal Page video uses separate endpoint. No assumptions that ordinary feed list contains Reels. Page video scheduling exists; validate the exact endpoint and supported window (not interchangeable with Reels).
- Poll upload and processing; subscribe to allowed webhooks with signature verification. Messenger reply windows and allowed tags only; no unsolicited outreach. Insights definitions and retention can change; version metric mappings.
- Sources: https://developers.facebook.com/docs/graph-api/reference/page/videos ; https://developers.facebook.com/docs/graph-api/reference/pagepost ; https://developers.facebook.com/docs/video-api/guides/reels-publishing/ ; https://developers.facebook.com/docs/permissions/ ; https://developers.facebook.com/docs/messenger-platform/

## Instagram
- Professional (Business/Creator) account. Prefer Instagram API with Instagram Login using graph.instagram.com; this route does not require a linked Facebook Page. Do not mix permissions or tokens with Facebook Login mode.
- Candidate scopes instagram_business_basic, instagram_business_content_publishing, instagram_business_manage_comments, instagram_business_manage_messages; confirm current insights permissions and support by login mode. Check App Review/Advanced Access and account eligibility.
- Publish create media container -> poll readiness -> publish; provider-supported upload or short-lived signed temporary source URL when required for permitted ingestion; no permanent public storage or video library. Reels specifications, publishing limit, container expiration and processing states checked dynamically.
- Scheduling via server due-time job when no provider scheduling endpoint, prepare container close to time; do not reuse expired containers. Comment moderation and messages only supported conversations and allowed windows.
- Sources: https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/ ; https://developers.facebook.com/docs/instagram-platform/ ; https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/

## TikTok
- Internal-only tool for owned SimVerse accounts is explicitly outside intended use of Direct Post Content Posting API. Do not enable Direct Post, even if a token/scope is available. Unaudited Direct Post also has private-only/creator/post restrictions. Do not design around or evade audit.
- Evaluate Accounts API for Business: official authorized use includes owned-account organic video/photo publishing, comment moderation, profile/post insights. Apply for approval, confirm account eligibility, scopes, region, developer/business verification, quota and terms. Approval not guaranteed. Never use this API to download TikTok videos/images, migrate provider media or build influencer rankings.
- Default manual fallback: user's own local MP4 export, user-editable caption/hashtags, open official TikTok; owner explicitly attests that the selected manual destination was posted before cleanup, optionally records remote ID/link. Do not imply manual is API-confirmed. Draft upload (video.upload) only if explicitly approved and compliant; not a bypass.
- If approved Business connector later: validate account-specific limits, consent, privacy/disclosure, music rights, content requirements, processing/reconciliation; no watermark added by integration in violation of policies. Business permission is not a Direct Post audit substitute.
- Display API (optional) can expose permitted profile/public video info only when approved; not equivalent to private analytics, messaging, or comments.
- Sources: https://developers.tiktok.com/docs/en/content-sharing-guidelines ; https://developers.tiktok.com/docs/en/content-posting-api-get-started ; https://business-api.tiktok.com/portal/docs/accounts-api-overview/v1.3 ; https://developers.tiktok.com/doc/display-api-overview/

## Capability states and approval checklist
| Capability | YouTube | Facebook | Instagram | TikTok |
|---|---|---|---|---|
| Read own posts/profile | conditional | conditional | conditional | conditional |
| Publish/schedule | conditional | conditional | conditional | manual by default; approved Business only |
| Insights | conditional | conditional | conditional | approved API |
| Comments | conditional | conditional | conditional | approved Business only |
| Messages | not supported | conditional | conditional | unverified / disabled |
| Revenue | eligible scopes | unverified / disabled | unverified / disabled | unverified / disabled |

No real capability enabled in foundation. Persist approval evidence/version, granted scopes, token expiry, permission checked date, account type, last successful call; revoke immediately on 401/403 or provider revoke event. Feature flags default false. Use official sandbox/test accounts and submit privacy policy, deletion URL, screenshots/screencast, exact use-case description when required. Never claim approval based on a successful mock test.

## Transient media
Prefer official upload sessions where feasible; only retain temporary server bytes if a provider or durable job requires them. Confirm all selected destinations (not just upload accepted) before cleanup; manual TikTok must be clearly owner-attested. No permanent video library, provider media re-download or transfer from Creator API.

## Scheduling detail (2026-12-06)
See [SCHEDULING.md](SCHEDULING.md). Page Videos native schedule window documented 10 min–6 months, Reels edge exposes SCHEDULED and scheduled_publish_time; verify Reels-specific window, API version and approved account. Instagram create/publish near due; TikTok approved Business only or manual. YouTube Shorts is intent/format, not a separate upload endpoint. No current active publish capability.

## Short-form metadata
See [SHORT-CONTENT.md](SHORT-CONTENT.md) for source references, platform mapping, preview guardrails and current 90-second product scope. No fake title on Instagram/TikTok, YouTube tags are separate, and actual account-specific provider limits must be verified at activation.
