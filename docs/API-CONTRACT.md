# Proposed full API contract

The private preview subset is implemented in [API-PREVIEW.md](API-PREVIEW.md). Other routes remain disabled; planned paths below may change.

Same-origin HTTPS /api/v1; JSON unless upload part. Auth + workspace membership on every resource. Cursor pagination, UTC timestamps, request IDs, optimistic revision (If-Match or explicit revision), idempotency keys for mutations. OpenAPI schema generated when implementation begins. Unimplemented routes return FEATURE_DISABLED after auth; unconfigured Worker fails closed.

| Method / path | Semantics |
|---|---|
| GET /api/health | public minimal process health; ready false during foundation |
| GET /api/v1/me | identity/roles/timezone; no credentials |
| GET /api/v1/accounts | connection status and capabilities (never tokens) |
| POST /api/v1/accounts/:platform/connect | start reviewed OAuth, state/PKCE |
| GET /api/v1/oauth/:platform/callback | validate state then server token exchange |
| DELETE /api/v1/accounts/:id | owner revoke, block scheduled jobs, retention cleanup |
| POST /api/v1/uploads | verify limits; create resumable session/idempotency |
| POST /api/v1/uploads/:id/parts | sign scoped upload part |
| POST /api/v1/uploads/:id/complete | verify storage/size/hash; ready or quarantine |
| DELETE /api/v1/uploads/:id | abort incomplete |
| GET /api/v1/assets | paginated search |
| POST /api/v1/assets/:id/variants | non-destructive transform job |
| GET /api/v1/drafts | list draft metadata |
| POST /api/v1/drafts | create draft |
| PATCH /api/v1/drafts/:id | edit, revision check, invalidate approval |
| POST /api/v1/drafts/:id/validate | per-target format/capability/preflight results |
| POST /api/v1/drafts/:id/approve | owner consent, snapshot/revision check |
| POST /api/v1/targets/:id/schedule | durable scheduling after approval |
| POST /api/v1/targets/:id/cancel | safe cancel only before side effect |
| POST /api/v1/targets/:id/reconcile | authorized read-only recovery |
| GET /api/v1/targets/:id | state, timeline, external IDs (if known) |
| GET /api/v1/metrics | per-platform metric definitions/freshness |
| GET /api/v1/comments | authorized pagination |
| POST /api/v1/comments/:id/reply | explicit user approval + grant |
| GET /api/v1/conversations | authorized Meta only |
| POST /api/v1/conversations/:id/reply | window policy + consent |
| POST /api/v1/ai/drafts | opt-in original content; no automatic side effects |
| GET /api/v1/audit | authorized owner-only access |
| POST /api/webhooks/:platform | verify signature before parsing/queuing |

Example error: {"error":{"code":"MISSING_GRANT","message":"ยังไม่ได้รับสิทธิ์เผยแพร่","requestId":"opaque-id","retryable":false}}
Codes: UNAUTHENTICATED(401), FORBIDDEN(403), NOT_FOUND(404 no existence leak), REVISION_CONFLICT(409), INVALID_MEDIA(422), MISSING_GRANT(403), POLICY_BLOCKED(403), RATE_LIMITED(429 with Retry-After), OUTCOME_UNKNOWN(202/reconcile), FOUNDATION_ONLY(503). Use 202 for asynchronous accepted jobs, not proof of posted. Explicit time/capability/approval validation server-side. Never put secrets in responses.
