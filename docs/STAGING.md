# Private posting preview — minimal setup

No permanent clip storage or R2 required. No live social API, upload or publish in this preview. This commit does not provision a Cloudflare account/resource, connect credentials or deploy.

1. Create isolated staging D1 and a Cloudflare Access self-hosted application on a protected hostname, owner-only allowlist/MFA and short session.
2. Copy wrangler.staging.example.jsonc to ignored wrangler.staging.local.jsonc. Fill D1 ID, STUDIO_ORIGIN exact HTTPS origin, Access issuer/team and AUD, WORKSPACE_ID. Keep workers.dev/preview URLs disabled. Do not commit account identifiers/secrets. Only add the protected route after Access policy exists.
3. Node 22+, npm install, npm run check. Generate reviewed package-lock before production; use isolated staging only. Run migrations locally first, then explicitly target staging remote only after review:
   - npx wrangler d1 migrations apply simverse-studio-staging --local --config wrangler.staging.local.jsonc
   - Same with --remote only for verified staging. 0001 retained, 0002_transient_publish new.
4. Create workspace and owner row using trusted Access subject (from verified identity, never email header or unverified JWT). No first-visitor auto-admin. Never store real JWT in Git.
5. Verify unauthenticated/static/direct origin denied; wrong issuer/aud/expired token and nonmember denied; owner sees /api/v1/me; viewer cannot prepare; unsafe origin rejected.
6. Verify file picker previews a local MP4 without any network upload; no library menu or endpoint; all unimplemented API paths disabled.

## Future live publishing
Configure Google/Meta/TikTok only when relevant scope approved. Add temporary private storage only when provider ingest/retry/schedule needs bytes. No R2 library, FFmpeg, or Creator integration. Implement staging upload, provider confirmations, job recovery, automatic cleanup scheduler and owner-reviewed abandonment before accepting any temporary server bytes. Test real D1/R2 if chosen; current tests use SQLite/mock storage. Do not use production content until review gates pass.

## Optional YouTube read-only connection
After Access + D1 are verified, see [YOUTUBE-SETUP.md](YOUTUBE-SETUP.md). Apply migration 0003; enable optional OAuth only with reviewed test credentials. Base preview continues to require no R2. Upload/publishing stays disabled.

Apply migration 0004 for v0.1.4 metadata calendar. No new storage or queue binding. Test saved/reloaded plans, editing conflicts, workspace isolation and Thai dates. There is no Cron trigger or automatic posting in this preview; see SCHEDULING.md before enabling future resources.

## Workers Builds
See [DEPLOYMENT.md](DEPLOYMENT.md). Build Vite before Wrangler deploy. CI exercises clean dist dry-run without deploying. The root config intentionally has no real DB or route; configure protected staging separately. Do not assume Git deploy is live/usable until verified.

Apply migration 0005 for the internal execution ledger only after reviewing all migrations against isolated staging. No new bindings or trigger are enabled; no real job creation or provider write route. See EXECUTION-QUEUE.md.

Public UI preview is separately deployed from the root config (demo.ts, workers.dev true). It cannot access D1/OAuth. For private staging use wrangler.staging.example.jsonc -> ignored local config with index.ts, workers.dev false, Access and verified membership. Never connect real provider credentials to public demo service.
