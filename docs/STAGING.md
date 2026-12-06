# Private preview — setup and release gate

This commit implements a private staging slice. It does NOT create Cloudflare resources, Access policies, a live domain or social OAuth apps. Do not use with production content yet. Keep workers.dev and preview URLs disabled; protected hostname only. No auto-deploy.

## Provisioning (owner/administrator)
1. Create isolated staging D1 and private R2 bucket; R2 public development URL/custom public access disabled. Use a separate staging domain and Cloudflare Access self-hosted app. Allow only intended owner identities. Enforce MFA with identity provider and short session duration.
2. Copy wrangler.staging.example.jsonc to ignored wrangler.staging.local.jsonc. Replace placeholder IDs, origin, exact Access team issuer and application AUD. Configure route/custom domain ONLY behind Access. Do not commit actual account settings. Never expose a service binding or unprotected route. ENABLE_PREVIEW_UPLOAD remains false until the smoke checks pass.
3. Install dependencies, run npm run check, build; use Wrangler with explicit config. For migration validation first use --local. Apply staging migrations only after confirming the database name and environment.
   - npx wrangler d1 migrations apply simverse-studio-staging --local --config wrangler.staging.local.jsonc
   - After review, use --remote for the isolated staging DB, not production.
4. Initialize workspace and member with trusted Access subject from the authorized identity provider/verified token, not an unverified email/header. In the staging DB run parameterized equivalents of:
   - INSERT INTO workspaces(id,name,timezone,created_at) VALUES('staging','SimVerse Studio','Asia/Bangkok',<UTC timestamp>);
   - INSERT INTO members(workspace_id,identity_subject,role) VALUES('staging',<verified subject>,'owner');
   Never paste the JWT or account identifiers into Git. No first-visitor auto-admin or developer login bypass.
5. Deploy staging only after Access and route protection, using explicit config. Verify signed-in owner gets 200 on /api/v1/me; unknown member gets 403; unauthenticated paths fail (including static files, direct routes, download and /api); wrong issuer/audience, expired token, forged header and cross-origin POST fail.
6. Verify R2 private bucket and D1 isolation; set ENABLE_PREVIEW_UPLOAD=true only on isolated staging. Test with non-sensitive <=16 MiB MP4. Re-upload same bytes and confirm one asset in workspace; verify download and second workspace isolation. Validate real Cloudflare D1/R2 behavior; SQLite/in-memory test is not a live service test.
7. Keep publish, OAuth, messaging, delete, AI routes disabled. After tests review before exposing any real account data.

## Implemented preview scope
- JWT signature (RS256), issuer, audience, expiration and optional nbf validated through jose with trusted Cloudflare JWKS. Server-side DB membership; no unsigned header impersonation. Exact origin for all unsafe methods; no CORS. Static assets protected too.
- GET /api/v1/me, GET /api/v1/assets (50 per page, cursor), POST /api/v1/assets/import?filename= (raw MP4 body), GET /api/v1/assets/:id/download. All other APIs closed. Viewer cannot import.
- MP4 upload cap 16 MiB; bounded reads; top-level box sanity, SHA-256 computed by server and checked by R2. Workspace-deduplicated DB and deterministic object key; original download is attachment, not inline. Structure-only is not codec/media/security or platform certification. No public URLs.
- Known limits: single-request upload, no multipart/resume, no range playback, no thumbnails/codec/duration validation, no enforced total storage budget or rate limiting, no automated orphan GC or deletion, no provider integration. R2 write before DB insert can leave an orphan if DB fails; retry same bytes uses same key; investigate before deletion. Concurrent same-byte upload converges using unique DB key, but stress and failure-injection need live service tests.
- Production gates: audited dependency lockfile, Access and live staging validation, per-workspace rate/size/total quota, audit, reconciliation/GC, multipart, stronger media validation, lifecycle, privacy policy, real device/E2E and operational review. Preview cap deliberately chosen for Worker memory; not sufficient for full SimVerse recordings.

Official references: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/ ; https://developers.cloudflare.com/d1/best-practices/local-development/ ; https://developers.cloudflare.com/r2/api/workers/workers-api-reference/
