-- Draft schema for local/staging validation, not an applied production migration.
PRAGMA foreign_keys = ON;
CREATE TABLE workspaces (
  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, timezone TEXT NOT NULL DEFAULT 'Asia/Bangkok', created_at TEXT NOT NULL
);
CREATE TABLE members (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  identity_subject TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('owner','editor','viewer')),
  PRIMARY KEY(workspace_id,identity_subject)
);
CREATE TABLE accounts (
  id TEXT PRIMARY KEY NOT NULL, workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK(platform IN ('youtube','facebook','instagram','tiktok')),
  external_account_id TEXT NOT NULL, display_name TEXT NOT NULL, connection_state TEXT NOT NULL CHECK(connection_state IN ('connected','revoked','expired','blocked')),
  created_at TEXT NOT NULL, UNIQUE(workspace_id,id), UNIQUE(workspace_id,platform,external_account_id)
);
-- Envelope-encrypted credentials only; no raw tokens or credentials in audit logs.
CREATE TABLE account_grants (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  encrypted_credentials BLOB NOT NULL, encryption_key_version TEXT NOT NULL, granted_scopes_json TEXT NOT NULL, expires_at TEXT, checked_at TEXT NOT NULL
);
CREATE TABLE assets (
  id TEXT PRIMARY KEY NOT NULL, workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  sha256 TEXT NOT NULL CHECK(length(sha256)=64), object_key TEXT NOT NULL UNIQUE, size_bytes INTEGER NOT NULL CHECK(size_bytes>0),
  mime TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('uploading','ready','quarantined','deleted')),
  created_at TEXT NOT NULL, UNIQUE(workspace_id,id), UNIQUE(workspace_id,sha256)
);
CREATE TABLE variants (
  id TEXT PRIMARY KEY NOT NULL, workspace_id TEXT NOT NULL, asset_id TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE, transform_json TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('pending','ready','failed')),
  UNIQUE(workspace_id,id), FOREIGN KEY(workspace_id,asset_id) REFERENCES assets(workspace_id,id)
);
CREATE TABLE drafts (
  id TEXT PRIMARY KEY NOT NULL, workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0), created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(workspace_id,id)
);
CREATE TABLE targets (
  id TEXT PRIMARY KEY NOT NULL, workspace_id TEXT NOT NULL, draft_id TEXT NOT NULL, account_id TEXT NOT NULL, variant_id TEXT NOT NULL,
  snapshot_json TEXT, snapshot_sha256 TEXT, approved_by TEXT, approved_at TEXT, scheduled_at TEXT,
  state TEXT NOT NULL CHECK(state IN ('draft','approved','scheduled','queued','uploading','processing','reconcile','published','retry_wait','blocked','manual_required','cancelled','failed')),
  external_post_id TEXT, remote_operation_id TEXT, updated_at TEXT NOT NULL,
  UNIQUE(workspace_id,id), UNIQUE(workspace_id,draft_id,account_id), UNIQUE(account_id,external_post_id),
  FOREIGN KEY(workspace_id,draft_id) REFERENCES drafts(workspace_id,id), FOREIGN KEY(workspace_id,account_id) REFERENCES accounts(workspace_id,id), FOREIGN KEY(workspace_id,variant_id) REFERENCES variants(workspace_id,id),
  CHECK(state != 'published' OR external_post_id IS NOT NULL)
);
CREATE INDEX targets_due ON targets(state,scheduled_at);
CREATE TABLE jobs (
  id TEXT PRIMARY KEY NOT NULL, workspace_id TEXT NOT NULL, target_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE, next_attempt_at TEXT NOT NULL, lease_until TEXT, lease_version INTEGER NOT NULL DEFAULT 0, attempt_count INTEGER NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
  FOREIGN KEY(workspace_id,target_id) REFERENCES targets(workspace_id,id), UNIQUE(workspace_id,target_id)
);
CREATE INDEX jobs_due ON jobs(next_attempt_at,lease_until);
CREATE TABLE job_attempts (
  id TEXT PRIMARY KEY NOT NULL, job_id TEXT NOT NULL REFERENCES jobs(id),
  attempt_no INTEGER NOT NULL CHECK(attempt_no>0), started_at TEXT NOT NULL, finished_at TEXT, safe_error_code TEXT, remote_operation_id TEXT, UNIQUE(job_id,attempt_no)
);
CREATE TABLE webhook_receipts (
  platform TEXT NOT NULL, external_event_id TEXT NOT NULL, received_at TEXT NOT NULL, processed_at TEXT, PRIMARY KEY(platform,external_event_id)
);
CREATE TABLE metric_snapshots (
  id TEXT PRIMARY KEY NOT NULL, workspace_id TEXT NOT NULL, account_id TEXT NOT NULL,
  external_object_id TEXT NOT NULL, metric_name TEXT NOT NULL, metric_value REAL NOT NULL, unit TEXT NOT NULL,
  period_start TEXT NOT NULL, period_end TEXT NOT NULL, observed_at TEXT NOT NULL, definition_version TEXT NOT NULL,
  FOREIGN KEY(workspace_id,account_id) REFERENCES accounts(workspace_id,id),
  UNIQUE(account_id,external_object_id,metric_name,period_start,period_end,definition_version)
);
CREATE TABLE audit_events (
  id TEXT PRIMARY KEY NOT NULL, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  actor_subject TEXT NOT NULL, action TEXT NOT NULL, resource_id TEXT NOT NULL, request_id TEXT NOT NULL, created_at TEXT NOT NULL, safe_detail_json TEXT NOT NULL
);
