# Implemented private preview API

The full planned contract remains docs/API-CONTRACT.md. This slice uses the following endpoints; every route except minimal health requires verified Access JWT and membership. All mutations additionally require same-origin Origin.

- GET /api/v1/me -> workspace {id,name,timezone,role}, media {available,canImport,maxBytes}, publishingEnabled:false.
- GET /api/v1/assets?before=<asset-id> -> items (max 50), nextCursor. Only workspace ready storage objects; ready does NOT mean safe to publish.
- POST /api/v1/assets/import?filename=<urlencoded name> -> raw video/mp4 or application/octet-stream, <=16 MiB; 201 {asset,duplicate:false}, 200 {asset,duplicate:true}; no client-supplied workspace ID, storage key or hash. Owner/editor only, flag required. Repeated identical content in same workspace dedups. Do not call it resumable.
- GET /api/v1/assets/:id/download -> authenticated attachment, no-store, no public URL, no Range support.

Errors: SETUP_REQUIRED(503), UNAUTHENTICATED(401), FORBIDDEN/ORIGIN_DENIED(403), FILE_TOO_LARGE(413), INVALID_MEDIA(415/422), NOT_FOUND(404), MEDIA_UNAVAILABLE/MEDIA_DISABLED/FEATURE_DISABLED(503), ASSET_REVIEW_REQUIRED(409). No provider credentials. No publishing endpoints.

See STAGING.md for limits and remaining gates.
