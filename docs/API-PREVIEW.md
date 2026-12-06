# Implemented posting preview API

- GET /api/health: minimal, ready:false and publishingEnabled:false.
- GET /api/v1/me: verified Access JWT + DB membership, returns workspace and compose {canPrepare,uploadEnabled:false}, publishingEnabled:false.
- Worker also protects UI/static assets. No R2 binding required. Local video preview in browser uses blob URL; never sends bytes.
- Every other /api path fails closed after authorization; old /assets, import/download, upload, publish and cleanup routes absent. No live provider calls.
- cleanupCompletedBatch is internal tested helper only, not a scheduled worker or endpoint. Will be connected to verified publishing in a later milestone.

See STAGING.md and ROADMAP.md.
