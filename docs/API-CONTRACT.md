# Proposed full API contract (publish-first)

Implemented preview subset: [API-PREVIEW.md](API-PREVIEW.md). No central asset/library endpoints. Same-origin HTTPS, verified Access JWT + workspace role, exact origin on unsafe methods, JSON metadata, idempotent mutation and cursor pagination. Token not returned to browser.

| Method/path | Planned behavior |
|---|---|
| GET /api/health | minimal process status |
| GET /api/v1/me | verified identity/permissions |
| GET /api/v1/accounts | connection/capability status |
| POST /api/v1/accounts/:platform/connect | start OAuth |
| GET /api/v1/oauth/:platform/callback | validated state exchange |
| DELETE /api/v1/accounts/:id | owner revoke; block pending jobs |
| POST /api/v1/batches | compose metadata and selected destinations, no library |
| POST /api/v1/batches/:id/approve | owner seals immutable snapshot |
| POST /api/v1/batches/:id/source | approved transient source upload/session if needed (bounded/multipart); no public media URL |
| POST /api/v1/batches/:id/publish | preflight + queue/send approved intent |
| GET /api/v1/batches/:id | status, history, cleanup state; no storage key |
| GET /api/v1/batches | post history pagination (not media library) |
| POST /api/v1/targets/:id/reconcile | read-only recovery |
| POST /api/v1/targets/:id/manual-confirm | authenticated owner attests manual publication |
| POST /api/v1/batches/:id/abandon | separate explicit owner confirmation; pending/unknown remote side effects reconciled; cleanup only after safe cancellation, not implemented |
| GET /api/v1/metrics | platform-specific definitions/freshness |
| GET /api/v1/comments | approved data |
| POST /api/v1/comments/:id/reply | explicit user approval |
| GET /api/v1/conversations | permitted Meta data |
| POST /api/v1/conversations/:id/reply | policy window check |
| POST /api/v1/ai/drafts | opt-in original content metadata |
| POST /api/webhooks/:platform | verified signature and replay handling |

No client-facing generic delete-file API. Cleanup is internal after completion; preserve records. All unimplemented endpoints fail closed. Codes SETUP_REQUIRED, UNAUTHENTICATED, FORBIDDEN, ORIGIN_DENIED, FEATURE_DISABLED, INVALID_MEDIA, MISSING_GRANT, OUTCOME_UNKNOWN, REVISION_CONFLICT, RATE_LIMITED. 202 means accepted work, not published.
