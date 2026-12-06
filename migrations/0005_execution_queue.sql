-- Durable execution ledger for future APPROVED, account-bound posting batches.
-- No migration creates executable jobs from publication_plans. No live scheduler
-- or provider adapter is registered by this migration or its internal helpers.
CREATE TABLE execution_jobs (
 id TEXT PRIMARY KEY NOT NULL,
 workspace_id TEXT NOT NULL,
 batch_id TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','facebook','instagram','tiktok')),
 account_id TEXT NOT NULL,
 external_account_id TEXT NOT NULL,
 approved_by TEXT NOT NULL,
 approved_at TEXT NOT NULL,
 snapshot_json TEXT NOT NULL CHECK(length(snapshot_json)<=40000 AND json_valid(snapshot_json)),
 snapshot_sha256 TEXT NOT NULL CHECK(length(snapshot_sha256)=64 AND snapshot_sha256 NOT GLOB '*[^0-9a-f]*'),
 source_sha256 TEXT NOT NULL CHECK(length(source_sha256)=64 AND source_sha256 NOT GLOB '*[^0-9a-f]*'),
 due_ms INTEGER NOT NULL CHECK(due_ms>0),
 next_attempt_ms INTEGER NOT NULL CHECK(next_attempt_ms>=due_ms),
 phase TEXT NOT NULL DEFAULT 'waiting' CHECK(phase IN ('waiting','sending','reconcile','checking','confirmed','blocked','failed','late_review')),
 lease_id TEXT,
 lease_until_ms INTEGER,
 send_attempts INTEGER NOT NULL DEFAULT 0 CHECK(send_attempts BETWEEN 0 AND 5),
 check_attempts INTEGER NOT NULL DEFAULT 0 CHECK(check_attempts BETWEEN 0 AND 32),
 remote_operation_id TEXT CHECK(remote_operation_id IS NULL OR length(remote_operation_id) BETWEEN 1 AND 512),
 remote_post_id TEXT CHECK(remote_post_id IS NULL OR length(remote_post_id) BETWEEN 1 AND 512),
 confirmed_at TEXT,
 safe_code TEXT,
 updated_ms INTEGER NOT NULL,
 UNIQUE(batch_id,platform),
 UNIQUE(account_id,remote_post_id),
 FOREIGN KEY(workspace_id,batch_id) REFERENCES publish_batches(workspace_id,id),
 FOREIGN KEY(batch_id,platform) REFERENCES publish_batch_targets(batch_id,platform),
 FOREIGN KEY(workspace_id,account_id) REFERENCES accounts(workspace_id,id),
 CHECK((phase IN ('sending','checking') AND lease_id IS NOT NULL AND lease_until_ms IS NOT NULL)
    OR (phase NOT IN ('sending','checking') AND lease_id IS NULL AND lease_until_ms IS NULL)),
 CHECK((phase='confirmed' AND remote_post_id IS NOT NULL AND confirmed_at IS NOT NULL)
    OR (phase!='confirmed' AND remote_post_id IS NULL AND confirmed_at IS NULL))
);
CREATE INDEX execution_jobs_due ON execution_jobs(workspace_id,phase,next_attempt_ms,due_ms,id);
CREATE INDEX execution_jobs_expired ON execution_jobs(workspace_id,phase,lease_until_ms);
-- The future activation service must additionally verify the actual source hash,
-- current permission/credentials, owner consent and metadata before insertion.
-- An INSERT cannot use drafts, manual targets, foreign accounts or unsealed batches.
CREATE TRIGGER execution_job_insert_guard BEFORE INSERT ON execution_jobs
WHEN NEW.phase!='waiting' OR NEW.send_attempts!=0 OR NEW.check_attempts!=0
 OR NEW.remote_operation_id IS NOT NULL OR NEW.lease_id IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM publish_batches b JOIN publish_batch_targets t
   ON t.batch_id=b.id AND t.workspace_id=b.workspace_id
   JOIN accounts a ON a.workspace_id=b.workspace_id AND a.id=NEW.account_id
   JOIN members m ON m.workspace_id=b.workspace_id AND m.identity_subject=NEW.approved_by
   WHERE b.id=NEW.batch_id AND b.workspace_id=NEW.workspace_id AND b.sealed_at IS NOT NULL
     AND b.media_state='staged' AND t.platform=NEW.platform AND t.mode='api'
     AND t.state IN ('pending','scheduled') AND a.platform=NEW.platform
     AND a.external_account_id=NEW.external_account_id AND a.connection_state='connected' AND m.role='owner')
BEGIN SELECT RAISE(ABORT,'EXECUTION_NOT_APPROVED'); END;
CREATE TRIGGER execution_job_insert_target AFTER INSERT ON execution_jobs
BEGIN
 UPDATE publish_batch_targets SET state='scheduled'
 WHERE batch_id=NEW.batch_id AND workspace_id=NEW.workspace_id AND platform=NEW.platform;
END;
-- Consent, target and schedule must not be silently mutated after activation.
CREATE TRIGGER execution_job_immutable BEFORE UPDATE ON execution_jobs
WHEN NEW.id IS NOT OLD.id OR NEW.workspace_id IS NOT OLD.workspace_id OR NEW.batch_id IS NOT OLD.batch_id
 OR NEW.platform IS NOT OLD.platform OR NEW.account_id IS NOT OLD.account_id
 OR NEW.external_account_id IS NOT OLD.external_account_id OR NEW.approved_by IS NOT OLD.approved_by
 OR NEW.approved_at IS NOT OLD.approved_at OR NEW.snapshot_json IS NOT OLD.snapshot_json
 OR NEW.snapshot_sha256 IS NOT OLD.snapshot_sha256 OR NEW.source_sha256 IS NOT OLD.source_sha256
 OR NEW.due_ms IS NOT OLD.due_ms OR NEW.send_attempts<OLD.send_attempts OR NEW.check_attempts<OLD.check_attempts
 OR OLD.phase IN ('confirmed','blocked','failed','late_review')
 OR (OLD.remote_operation_id IS NOT NULL AND NEW.remote_operation_id IS NOT OLD.remote_operation_id)
 OR NOT (
    (OLD.phase='waiting' AND NEW.phase IN ('sending','late_review','blocked')) OR
    (OLD.phase='sending' AND NEW.phase IN ('waiting','reconcile','confirmed','blocked','failed')) OR
    (OLD.phase='reconcile' AND NEW.phase IN ('checking','blocked')) OR
    (OLD.phase='checking' AND NEW.phase IN ('reconcile','confirmed','blocked','failed'))
 )
BEGIN SELECT RAISE(ABORT,'EXECUTION_IMMUTABLE_OR_INVALID_TRANSITION'); END;
-- Reconcile cannot put a job back in the send queue. The only bounded retry is
-- from a sending attempt whose adapter explicitly established no side effect.
CREATE TRIGGER execution_job_no_retry_with_remote BEFORE UPDATE ON execution_jobs
WHEN NEW.phase='waiting' AND (OLD.phase!='sending' OR OLD.remote_operation_id IS NOT NULL OR NEW.remote_operation_id IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'REMOTE_OUTCOME_MUST_RECONCILE'); END;
CREATE TRIGGER execution_job_sync_target AFTER UPDATE OF phase ON execution_jobs
BEGIN
 UPDATE publish_batch_targets SET
  state=CASE NEW.phase WHEN 'waiting' THEN 'scheduled' WHEN 'sending' THEN 'uploading'
    WHEN 'reconcile' THEN 'reconcile' WHEN 'checking' THEN 'reconcile'
    WHEN 'confirmed' THEN 'api_confirmed' WHEN 'failed' THEN 'failed' ELSE 'blocked' END,
  remote_post_id=NEW.remote_post_id, confirmed_at=NEW.confirmed_at
 WHERE workspace_id=NEW.workspace_id AND batch_id=NEW.batch_id AND platform=NEW.platform AND mode='api';
END;
