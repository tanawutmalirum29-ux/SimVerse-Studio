# Implemented posting preview API

- GET /api/health: minimal, ready:false and publishingEnabled:false.
- GET /api/v1/me: verified Access JWT + DB membership, returns workspace and compose {canPrepare,uploadEnabled:false}, publishingEnabled:false.
- Worker also protects UI/static assets. No R2 binding required. Local video preview in browser uses blob URL; never sends bytes.
- Other than the YouTube read-only endpoints below, every /api path fails closed after authorization; old /assets, import/download, upload, publish and cleanup routes absent. No live provider calls.
- cleanupCompletedBatch is internal tested helper only, not a scheduled worker or endpoint. Will be connected to verified publishing in a later milestone.

See STAGING.md and ROADMAP.md.

## YouTube read-only slice
- GET /api/v1/accounts/youtube: safe status, verified channel metadata if access token unexpired; no token.
- POST /api/v1/accounts/youtube/connect: owner-only same-origin, returns official Google authorization URL; read-only online scope, pending flow valid 10 minutes.
- GET /api/v1/oauth/youtube/callback: authenticated owner, single-use state and PKCE; 303 clean redirect.
- DELETE /api/v1/accounts/youtube: owner-only local unlink and best-effort provider revoke, no video deletion.
See YOUTUBE-SETUP.md. No upload or live connection in CI.

## Editable planning calendar
GET /api/v1/plans?before=<id>; POST /api/v1/plans (owner/editor, client UUID idempotency key, label/sourceName/targets); PATCH and DELETE /api/v1/plans/:id require quoted If-Match revision and owner/editor. Targets have platform, kind, title, caption, localTime (Asia/Bangkok YYYY-MM-DDTHH:mm or null), UTC derived on server. Returns draft_only, mediaAttached:false, publishingEnabled:false. No activation endpoint. 422 invalid plan/schedule, 409 conflict, 428 missing revision, 413 size. See SCHEDULING.md.
