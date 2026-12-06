# Cloudflare Workers deployment — build before assets

Observed failure 2026-12-06: dependencies installed successfully, then npx wrangler deploy reported /opt/buildhome/repo/dist does not exist. Vite must build the frontend first; Wrangler's assets.directory points at its output.

## Workers Builds settings
- Project root: repository root
- Production branch: main
- Build command: npm run build
- Deploy command: npx wrangler deploy
- Node >=22. Wrangler version pinned in package.json.
- Alternative deploy command: npm run deploy (explicit frontend build then Wrangler). The repository also sets build.command to npm run build; this may build twice, but ensures the direct Wrangler workflow is covered. Do not point assets.directory at source code or commit generated dist.
- No secrets in build variables or VITE_*; runtime credentials must be Worker secrets.

The existing Workers Builds settings live in the Cloudflare dashboard, not in Git. This change does not modify those account settings. CI removes dist, runs Wrangler deploy --dry-run, and verifies dist/index.html to detect the original failure without publishing a Worker. If a pinned Wrangler version changes asset validation order, use the explicit build command before deploy.

## After deployment
Root wrangler.jsonc now explicitly enables workers.dev for the isolated public UI demo, with preview_urls disabled. It uses src/worker/demo.ts, which cannot access real data or OAuth. The separate private staging config keeps workers.dev disabled and uses src/worker/index.ts. A successful bundle or upload does NOT mean Studio is reachable or authenticated. Follow STAGING.md to provision separate D1 and an Access-protected domain, configure trusted issuer/AUD/origin and owner member, apply all migrations to the intended DB, verify /api/health and authorized /api/v1/me, and confirm unauthenticated static/API routes fail. Do not make an unauthenticated public bypass. Keep real publication disabled. Git-connected deployments may overwrite manually configured non-secret runtime vars/bindings; manage config for the actual protected environment explicitly and review before deploy.

Official docs: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ ; https://developers.cloudflare.com/workers/wrangler/custom-builds/ ; https://developers.cloudflare.com/workers/static-assets/binding/

## v0.1.7 — Public preview URL
Default Worker name simverse-studio, workers_dev:true, no custom domain or paid database required for demo. Expected URL: https://simverse-studio.tanawutmalirum29.workers.dev/ (existing Creator README identifies account subdomain; actual Studio deployment still needs confirmation). If the domain is absent, inspect Workers & Pages > simverse-studio > Settings > Domains & Routes; account subdomain must exist and workers.dev be enabled. Git deployment must finish successfully. The dashboard is the authority for actual URL and build logs. The demo makes no provider or mutation requests: plans use sessionStorage and local MP4 preview. Do not store real data or tokens on this Worker. Private staging uses separate service name and Access/D1; no auth bypass or demo branch in private Worker. CI performs Wrangler dry-run and Playwright Chromium desktop/tablet/phone using local Wrangler dev, not a production browser session.
