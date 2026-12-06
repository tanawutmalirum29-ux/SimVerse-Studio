-- Isolated read-only OAuth preview, one YouTube channel per workspace.
-- No uploads, media storage, refresh tokens or publication grants.
CREATE TABLE youtube_links (
  workspace_id TEXT PRIMARY KEY NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  flow_hash TEXT NOT NULL CHECK(length(flow_hash)=64),
  phase TEXT NOT NULL CHECK(phase IN ('pending','exchanging','connected','failed','revoking')),
  owner_subject TEXT,
  deadline_ms INTEGER,
  verifier_box TEXT,
  token_box TEXT,
  channel_id TEXT,
  channel_title TEXT,
  expires_ms INTEGER,
  checked_at TEXT,
  CHECK(phase!='pending' OR (owner_subject IS NOT NULL AND deadline_ms IS NOT NULL AND verifier_box IS NOT NULL)),
  CHECK(phase!='connected' OR (token_box IS NOT NULL AND channel_id IS NOT NULL AND channel_title IS NOT NULL AND expires_ms IS NOT NULL AND checked_at IS NOT NULL)),
  CHECK(phase='connected' OR (token_box IS NULL AND channel_id IS NULL AND channel_title IS NULL AND expires_ms IS NULL AND checked_at IS NULL)),
  CHECK(phase='pending' OR verifier_box IS NULL)
);
