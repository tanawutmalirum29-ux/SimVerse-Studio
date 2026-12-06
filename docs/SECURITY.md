# Security & compliance

## Identity and access
Private owner-first app. Cloudflare Access or equivalent identity provider on protected origin; verify identity JWT signature, issuer/audience/expiry server-side, map immutable subject to members, enforce workspace scope for each object/action. Do not trust a supplied email/header without verification. Secure HttpOnly SameSite cookies, CSRF token/origin checks for state-changing requests, strict CORS, CSP, no secrets in frontend. Least privilege; owner-only connect/revoke and destructive operations. Private preview implements signed Access JWT verification, DB membership and exact-origin mutation checks (no local bypass); Access cookie/session is handled by the identity provider. See STAGING.md. Live deployment, audit, total quota and additional security gates remain.

## OAuth
Provider-specific state bound to session, short TTL, single use, PKCE where supported, exact callback URI, no open redirects. Request read-only scopes first then write/revenue when user enables features. Store encrypted token envelopes (AEAD, random nonce, key version, associated workspace/account data); key in Worker secret; rotate with migration, lock refresh to avoid race. Token and refresh never in JS/localStorage, URL, logs, error response, queue. Revoke disconnect, purge provider data according to policy, prevent queued publish after revoke. Never request account password.

## Files and media
Private R2 bucket, per-workspace keys, signed short-lived URL or authorized proxy; verify file type using content, checksum, size, codec and dimensions. Limit upload duration and chunk count. Untrusted filenames are display metadata only; no path traversal. FFmpeg isolated, no shell interpolation or arbitrary remote URLs; restrict network access and resource limits. Delete orphan/incomplete uploads via lifecycle. Public source repo contains no account-specific content.

## Publish integrity
Explicit consent for every destination, immutable versioned metadata/asset snapshot, least-privileged server adapter; audit action, job ID, sanitized result. Idempotency at DB, outbox, job lease and provider session. Unknown result -> reconcile, never blindly retry. Use human approval for destructive actions, AI-generated replies, or publishing. Rate limit by workspace/account; kill switch per provider.

## Webhooks and logs
Verify provider signatures against raw body, constant-time comparison where applicable, freshness/challenge, replay dedup by trusted ID; map account to workspace; reject unknown mapping. Acknowledge and process asynchronously, log only sanitized codes/IDs; avoid full payloads. Redact authorization headers, cookies and signed URLs. Audit retention separately from provider data.

## Privacy
Maintain privacy notice, data deletion instructions/callback as needed, documented retention per provider and purpose, data subject requests and applicable privacy law review before launch. Delete cached data on revocation and policy deadlines, minimize viewer data. AI off by default for viewer/provider data; never send credentials or private messages to model provider. Use original user-owned content for AI. Do not mix YouTube API metrics into unauthorized composite metrics.

## Threat model and release checks
OAuth CSRF/code replay; account swapping; IDOR across workspaces; stolen tokens; upload abuse; SSRF; webhook forgery/replay; duplicate posting; unexpected AI sends; queue poison; public origin bypass. Test every case, secret scanning/dependency review, isolated environments, backups and restore. No production deploy until these are implemented and verified; foundation is not a secure live dashboard.
