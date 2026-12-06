import type {D1Database,TemporaryStorage} from "./bindings.ts";

export type CleanupResult = "not_eligible" | "deleted" | "retry_required";
// Internal worker building block; never exposed as a client deletion route.
// Call after verified target completion and from the future scheduled recovery job.
// The bucket is private and dedicated to transient posting data, not a library.
// IDs and keys are server-generated. Do not reuse a batch ID or overwrite its staged
// object after it has been sealed. Keep metadata even after bytes are removed.
export async function cleanupCompletedBatch(db:D1Database,storage:TemporaryStorage,workspaceId:string,batchId:string,now=new Date().toISOString()):Promise<CleanupResult>{
  if(!/^[A-Za-z0-9_-]{1,80}$/.test(workspaceId)||!/^[A-Za-z0-9_-]{1,80}$/.test(batchId))return "not_eligible";
  const key="pending/"+workspaceId+"/"+batchId+"/source.mp4";
  // Atomic eligibility + claim. An already deleting row is safe to retry: object
  // deletion is idempotent, and a sealed batch cannot gain or regress targets.
  try {
    const claimed=await db.prepare(`
      UPDATE publish_batches SET media_state='deleting'
      WHERE workspace_id=? AND id=? AND sealed_at IS NOT NULL
        AND media_state IN ('staged','deleting') AND temporary_object_key=?
        AND expected_destinations=(SELECT count(*) FROM publish_batch_targets t WHERE t.workspace_id=publish_batches.workspace_id AND t.batch_id=publish_batches.id)
        AND NOT EXISTS(
          SELECT 1 FROM publish_batch_targets t WHERE t.workspace_id=publish_batches.workspace_id AND t.batch_id=publish_batches.id
          AND NOT ((t.mode='api' AND t.state='api_confirmed' AND t.remote_post_id IS NOT NULL AND length(trim(t.remote_post_id))>0 AND t.confirmed_at IS NOT NULL)
                   OR (t.mode='manual' AND t.state='manual_confirmed' AND t.confirmed_by IS NOT NULL AND length(trim(t.confirmed_by))>0 AND t.confirmed_at IS NOT NULL))
        )
      RETURNING id
    `).bind(workspaceId,batchId,key).first<{id:string}>();
    if(!claimed)return "not_eligible";
    await storage.delete(key);
    await db.prepare("UPDATE publish_batches SET media_state='deleted',temporary_object_key=NULL,deleted_at=? WHERE workspace_id=? AND id=? AND media_state='deleting' AND temporary_object_key=?").bind(now,workspaceId,batchId,key).run();
    return "deleted";
  }catch{return "retry_required";}
}
