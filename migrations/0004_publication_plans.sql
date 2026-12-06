-- Editable metadata-only plans. Never a queue and never publication approval.
-- Future activation creates a separate immutable publish batch and account-bound
-- targets only after owner approval, durable source and verified grants.
CREATE TABLE publication_plans (
 id TEXT PRIMARY KEY NOT NULL,
 workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
 plan_json TEXT NOT NULL CHECK(length(plan_json)<=40000 AND json_valid(plan_json)),
 next_planned_at TEXT,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 created_by TEXT NOT NULL,
 UNIQUE(workspace_id,id)
);
CREATE INDEX publication_plans_recent ON publication_plans(workspace_id,created_at DESC,id DESC);
CREATE INDEX publication_plans_dates ON publication_plans(workspace_id,next_planned_at);
