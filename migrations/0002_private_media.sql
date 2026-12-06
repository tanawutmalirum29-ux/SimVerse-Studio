-- Ready refers to persisted original only. No asset is cleared for publishing.
ALTER TABLE assets ADD COLUMN original_filename TEXT NOT NULL DEFAULT 'clip.mp4';
ALTER TABLE assets ADD COLUMN validation_state TEXT NOT NULL DEFAULT 'pending' CHECK(validation_state IN ('pending','structure_only'));
CREATE INDEX assets_workspace_recent ON assets(workspace_id,state,created_at DESC,id DESC);
