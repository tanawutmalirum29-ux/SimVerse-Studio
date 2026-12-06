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
Root wrangler.jsonc intentionally has no live D1 ID, Access configuration or domain route; workers.dev and preview_urls remain disabled. A successful bundle or upload does NOT mean Studio is reachable or authenticated. Follow STAGING.md to provision separate D1 and an Access-protected domain, configure trusted issuer/AUD/origin and owner member, apply all migrations to the intended DB, verify /api/health and authorized /api/v1/me, and confirm unauthenticated static/API routes fail. Do not make an unauthenticated public bypass. Keep real publication disabled. Git-connected deployments may overwrite manually configured non-secret runtime vars/bindings; manage config for the actual protected environment explicitly and review before deploy.

Official docs: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ ; https://developers.cloudflare.com/workers/wrangler/custom-builds/ ; https://developers.cloudflare.com/workers/static-assets/binding/
