-- New posting workflow. 0001 is retained unchanged for migration compatibility;
-- its legacy asset/variant/draft/target tables are NOT used by the new workflow.
-- No storage objects are created by this migration.
CREATE TABLE publish_batches (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  expected_destinations INTEGER NOT NULL CHECK(expected_destinations BETWEEN 1 AND 4),
  sealed_at TEXT,
  temporary_object_key TEXT UNIQUE,
  media_state TEXT NOT NULL DEFAULT 'none' CHECK(media_state IN ('none','staged','deleting','deleted')),
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(workspace_id,id),
  CHECK((media_state IN ('none','deleted') AND temporary_object_key IS NULL) OR
        (media_state IN ('staged','deleting') AND temporary_object_key IS NOT NULL AND temporary_object_key = 'pending/' || workspace_id || '/' || id || '/source.mp4')),
  CHECK((media_state='deleted' AND deleted_at IS NOT NULL) OR (media_state!='deleted' AND deleted_at IS NULL))
);
CREATE TABLE publish_batch_targets (
  workspace_id TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  platform TEXT NOT NULL CHECK(platform IN ('youtube','facebook','instagram','tiktok')),
  mode TEXT NOT NULL CHECK(mode IN ('api','manual')),
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','scheduled','uploading','processing','reconcile','failed','blocked','cancelled','api_confirmed','manual_confirmed')),
  remote_post_id TEXT,
  confirmed_at TEXT,
  confirmed_by TEXT,
  PRIMARY KEY(batch_id,platform),
  FOREIGN KEY(workspace_id,batch_id) REFERENCES publish_batches(workspace_id,id),
  CHECK(state!='api_confirmed' OR (mode='api' AND remote_post_id IS NOT NULL AND length(trim(remote_post_id))>0 AND confirmed_at IS NOT NULL)),
  CHECK(state!='manual_confirmed' OR (mode='manual' AND confirmed_by IS NOT NULL AND length(trim(confirmed_by))>0 AND confirmed_at IS NOT NULL))
);
CREATE INDEX publish_batches_cleanup ON publish_batches(media_state,sealed_at);
-- Seal the destination snapshot before any provider effect. The executor must
-- authenticate owner consent and set confirmed states only from trusted results.
CREATE TRIGGER publish_batch_seal_check BEFORE UPDATE OF sealed_at ON publish_batches
WHEN OLD.sealed_at IS NULL AND NEW.sealed_at IS NOT NULL
AND (SELECT count(*) FROM publish_batch_targets WHERE batch_id=OLD.id AND workspace_id=OLD.workspace_id) != NEW.expected_destinations
BEGIN SELECT RAISE(ABORT,'DESTINATION_COUNT_MISMATCH'); END;
CREATE TRIGGER publish_batch_no_initial_seal BEFORE INSERT ON publish_batches
WHEN NEW.sealed_at IS NOT NULL OR NEW.media_state NOT IN ('none','staged')
BEGIN SELECT RAISE(ABORT,'SEAL_AFTER_DESTINATIONS'); END;
CREATE TRIGGER publish_batch_lock BEFORE UPDATE ON publish_batches
WHEN OLD.sealed_at IS NOT NULL AND (NEW.sealed_at IS NOT OLD.sealed_at OR NEW.expected_destinations!=OLD.expected_destinations OR NEW.id!=OLD.id OR NEW.workspace_id!=OLD.workspace_id)
BEGIN SELECT RAISE(ABORT,'SEALED_BATCH'); END;
CREATE TRIGGER publish_target_no_insert_after_seal BEFORE INSERT ON publish_batch_targets
WHEN EXISTS(SELECT 1 FROM publish_batches WHERE id=NEW.batch_id AND workspace_id=NEW.workspace_id AND sealed_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'SEALED_BATCH'); END;
CREATE TRIGGER publish_target_no_delete_after_seal BEFORE DELETE ON publish_batch_targets
WHEN EXISTS(SELECT 1 FROM publish_batches WHERE id=OLD.batch_id AND workspace_id=OLD.workspace_id AND sealed_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'SEALED_BATCH'); END;
CREATE TRIGGER publish_target_lock_after_seal BEFORE UPDATE ON publish_batch_targets
WHEN EXISTS(SELECT 1 FROM publish_batches WHERE id=OLD.batch_id AND workspace_id=OLD.workspace_id AND sealed_at IS NOT NULL)
AND (NEW.workspace_id!=OLD.workspace_id OR NEW.batch_id!=OLD.batch_id OR NEW.platform!=OLD.platform OR NEW.mode!=OLD.mode OR OLD.state IN ('api_confirmed','manual_confirmed'))
BEGIN SELECT RAISE(ABORT,'SEALED_OR_CONFIRMED_TARGET'); END;
CREATE TRIGGER publish_target_no_move_to_sealed BEFORE UPDATE ON publish_batch_targets
WHEN (NEW.batch_id!=OLD.batch_id OR NEW.workspace_id!=OLD.workspace_id)
AND EXISTS(SELECT 1 FROM publish_batches WHERE id=NEW.batch_id AND workspace_id=NEW.workspace_id AND sealed_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'SEALED_BATCH'); END;
CREATE TRIGGER publish_media_monotonic BEFORE UPDATE OF media_state,temporary_object_key ON publish_batches
WHEN (OLD.media_state='none' AND NEW.media_state NOT IN ('none','staged'))
 OR (OLD.media_state='staged' AND (NEW.media_state NOT IN ('staged','deleting') OR NEW.temporary_object_key IS NOT OLD.temporary_object_key))
 OR (OLD.media_state='deleting' AND (NEW.media_state NOT IN ('deleting','deleted') OR (NEW.media_state='deleting' AND NEW.temporary_object_key IS NOT OLD.temporary_object_key)))
 OR (OLD.media_state='deleted' AND NEW.media_state!='deleted')
BEGIN SELECT RAISE(ABORT,'INVALID_MEDIA_TRANSITION'); END;
