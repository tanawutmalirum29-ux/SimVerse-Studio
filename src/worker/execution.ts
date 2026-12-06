import type {D1Database,TemporaryStorage} from "./bindings.ts";
import type {Platform} from "../core/platforms.ts";
import {cleanupCompletedBatch} from "./cleanup.ts";

export const LEASE_MS=120000, LATE_GRACE_MS=15*60000, POLL_MS=60000, MAX_SEND_ATTEMPTS=5, MAX_CHECK_ATTEMPTS=32;
const LIMIT=50;
export type JobRef={id:string;workspace_id:string;kind:"dispatch"|"reconcile"};
type Phase="waiting"|"sending"|"reconcile"|"checking"|"confirmed"|"blocked"|"failed"|"late_review";
export type ClaimedJob={
 id:string;workspace_id:string;batch_id:string;platform:Platform;account_id:string;external_account_id:string;
 approved_by:string;approved_at:string;snapshot_json:string;snapshot_sha256:string;source_sha256:string;
 due_ms:number;next_attempt_ms:number;phase:"sending"|"checking";lease_id:string;lease_until_ms:number;
 send_attempts:number;check_attempts:number;remote_operation_id:string|null
};
export type ExecutionOutcome=
 | {kind:"accepted";operationId:string}
 | {kind:"published";postId:string}
 | {kind:"unknown";operationId?:string}
 | {kind:"not_sent";retryAfterMs?:number}
 | {kind:"blocked"} | {kind:"failed"};
export type ExecutionAdapter={
 readonly platform:Platform;
 // Read-only verification of current consent/account/permissions, credentials,
 // exact approved snapshot and source hash (dispatch). No publication in preflight.
 // A real adapter must bound every upstream call below the remaining lease.
 preflight(job:Readonly<ClaimedJob>):Promise<boolean>;
 dispatch(job:Readonly<ClaimedJob>):Promise<ExecutionOutcome>;
 // Read-only status lookup. It must never create or re-upload a remote post.
 reconcile(job:Readonly<ClaimedJob>):Promise<ExecutionOutcome>;
};
const columns="id,workspace_id,batch_id,platform,account_id,external_account_id,approved_by,approved_at,snapshot_json,snapshot_sha256,source_sha256,due_ms,next_attempt_ms,phase,lease_id,lease_until_ms,send_attempts,check_attempts,remote_operation_id";
const trustedId=/^[A-Za-z0-9_-]{1,80}$/;
const valid=(ref:JobRef)=>trustedId.test(ref.id)&&trustedId.test(ref.workspace_id)&&(ref.kind==="dispatch"||ref.kind==="reconcile");
const timestamp=(n:number)=>Number.isSafeInteger(n)&&n>0;
const remoteId=(value:unknown):string|null=>typeof value==="string"&&value.length>=1&&value.length<=512&&/^[A-Za-z0-9._:-]+$/.test(value)?value:null;

export async function scanDueJobs(db:D1Database,workspace:string,now=Date.now()):Promise<JobRef[]>{
 if(!trustedId.test(workspace)||!timestamp(now))return [];
 const data=await db.prepare(`
  SELECT id,workspace_id,CASE phase WHEN 'waiting' THEN 'dispatch' ELSE 'reconcile' END AS kind
  FROM execution_jobs WHERE workspace_id=? AND next_attempt_ms<=?
   AND ((phase='waiting' AND due_ms<=? AND due_ms>=? AND send_attempts<?)
        OR (phase='reconcile' AND check_attempts<?))
  ORDER BY next_attempt_ms,id LIMIT ?
 `).bind(workspace,now,now,now-LATE_GRACE_MS,MAX_SEND_ATTEMPTS,MAX_CHECK_ATTEMPTS,LIMIT).all<JobRef>();
 return data.results.map(row=>({id:row.id,workspace_id:row.workspace_id,kind:row.kind}));
}
// Called by a future scheduled handler. Expired sends are UNKNOWN, not safe retries.
// Work is bounded, and each update atomically updates its corresponding target.
export async function recoverExecutionJobs(db:D1Database,workspace:string,now=Date.now()){
 if(!trustedId.test(workspace)||!timestamp(now))return;
 await db.prepare(`
  UPDATE execution_jobs SET phase=CASE WHEN check_attempts>=? THEN 'blocked' ELSE 'reconcile' END,
    lease_id=NULL,lease_until_ms=NULL,next_attempt_ms=MAX(due_ms,?),safe_code='LEASE_EXPIRED',updated_ms=?
  WHERE workspace_id=? AND id IN (
    SELECT id FROM execution_jobs WHERE workspace_id=? AND phase IN ('sending','checking')
      AND lease_until_ms<=? ORDER BY lease_until_ms,id LIMIT ?
  )
 `).bind(MAX_CHECK_ATTEMPTS,now,now,workspace,workspace,now,LIMIT).run();
 await db.prepare(`
  UPDATE execution_jobs SET phase='late_review',safe_code='MISSED_SCHEDULE',updated_ms=?
  WHERE workspace_id=? AND id IN (SELECT id FROM execution_jobs WHERE workspace_id=? AND phase='waiting'
    AND due_ms<? ORDER BY due_ms,id LIMIT ?)
 `).bind(now,workspace,workspace,now-LATE_GRACE_MS,LIMIT).run();
}
export async function claimExecutionJob(db:D1Database,ref:JobRef,now=Date.now()):Promise<ClaimedJob|null>{
 if(!valid(ref)||!timestamp(now))return null;
 const lease=crypto.randomUUID();
 if(ref.kind==="dispatch"){
  // SQL gate is defense-in-depth; the real adapter must reverify all current
  // scopes, token lifetime, source and approved snapshot before remote effects.
  return db.prepare(`
    UPDATE execution_jobs SET phase='sending',lease_id=?,lease_until_ms=?,send_attempts=send_attempts+1,updated_ms=?
    WHERE workspace_id=? AND id=? AND phase='waiting' AND next_attempt_ms<=?
      AND due_ms<=? AND due_ms>=? AND send_attempts<? AND remote_operation_id IS NULL
      AND EXISTS(SELECT 1 FROM publish_batches b JOIN publish_batch_targets t
        ON t.batch_id=b.id AND t.workspace_id=b.workspace_id
        JOIN accounts a ON a.workspace_id=b.workspace_id AND a.id=execution_jobs.account_id
        JOIN members m ON m.workspace_id=b.workspace_id AND m.identity_subject=execution_jobs.approved_by
        WHERE b.id=execution_jobs.batch_id AND b.workspace_id=execution_jobs.workspace_id AND b.sealed_at IS NOT NULL
          AND b.media_state='staged' AND t.platform=execution_jobs.platform AND t.mode='api' AND t.state='scheduled'
          AND a.platform=execution_jobs.platform AND a.external_account_id=execution_jobs.external_account_id
          AND a.connection_state='connected' AND m.role='owner')
    RETURNING `+columns).bind(lease,now+LEASE_MS,now,ref.workspace_id,ref.id,now,now,now-LATE_GRACE_MS,MAX_SEND_ATTEMPTS).first<ClaimedJob>();
 }
 // Read-only reconciliation may proceed without staged bytes, but only after
 // the real adapter verifies current authorization; never dispatch from here.
 return db.prepare(`
    UPDATE execution_jobs SET phase='checking',lease_id=?,lease_until_ms=?,check_attempts=check_attempts+1,updated_ms=?
    WHERE workspace_id=? AND id=? AND phase='reconcile' AND next_attempt_ms<=? AND check_attempts<?
    RETURNING `+columns).bind(lease,now+LEASE_MS,now,ref.workspace_id,ref.id,now,MAX_CHECK_ATTEMPTS).first<ClaimedJob>();
}
export async function leaseIsCurrent(db:D1Database,job:ClaimedJob,now=Date.now()):Promise<boolean>{
 return !!await db.prepare("SELECT id FROM execution_jobs WHERE workspace_id=? AND id=? AND phase=? AND lease_id=? AND lease_until_ms>?").bind(job.workspace_id,job.id,job.phase,job.lease_id,now).first<{id:string}>();
}
export async function settleExecutionJob(db:D1Database,job:ClaimedJob,outcome:ExecutionOutcome,now=Date.now()):Promise<Phase|null>{
 if(!timestamp(now)||now<job.due_ms)return null;
 let phase:Phase="reconcile",code="OUTCOME_UNKNOWN",next=now+POLL_MS;
 let operation=job.remote_operation_id,post:string|null=null,confirmed:string|null=null;
 switch(outcome.kind){
  case "accepted":
  case "unknown":{
   const incoming=remoteId(outcome.operationId);
   // A conflicting remote identifier is not a safe retry or success.
   if(incoming&&operation&&incoming!==operation){phase="blocked";code="REMOTE_ID_CONFLICT";break;}
   operation=operation??incoming;
   code=outcome.kind==="accepted"&&incoming?"REMOTE_ACCEPTED":"OUTCOME_UNKNOWN";
   if(job.check_attempts>=MAX_CHECK_ATTEMPTS){phase="blocked";code="RECONCILE_LIMIT";}
   break;
  }
  case "published":{
   post=remoteId(outcome.postId);
   if(!post){phase="blocked";code="INVALID_REMOTE_POST_ID";break;}
   phase="confirmed";code="PROVIDER_CONFIRMED";confirmed=new Date(now).toISOString();break;
  }
  case "not_sent":{
   // ONLY a dispatch proven not sent is eligible for retry. A reconciliation
   // returning not_sent is deliberately manual review, not a new side effect.
   if(job.phase!=="sending"||operation){phase="blocked";code="RECONCILE_REVIEW_REQUIRED";break;}
   if(job.send_attempts>=MAX_SEND_ATTEMPTS){phase="blocked";code="RETRY_LIMIT";break;}
   const requested=outcome.retryAfterMs;
   const wait=typeof requested==="number"&&Number.isFinite(requested)&&requested>=0?Math.max(30000,Math.ceil(requested)):Math.min(300000,30000*2**(job.send_attempts-1));
   if(wait>LATE_GRACE_MS||now+wait>job.due_ms+LATE_GRACE_MS){phase="blocked";code="RETRY_AFTER_WINDOW";break;}
   phase="waiting";code="CONFIRMED_NOT_SENT";next=now+wait;break;
  }
  case "blocked":phase="blocked";code="PROVIDER_OR_PREFLIGHT_BLOCKED";break;
  case "failed":phase="failed";code="PROVIDER_CONFIRMED_FAILURE";break;
 }
 // Lease fencing prevents late responses from old workers changing newer state.
 // The migration trigger commits provider confirmation and target status atomically.
 const result=await db.prepare(`
  UPDATE execution_jobs SET phase=?,lease_id=NULL,lease_until_ms=NULL,next_attempt_ms=?,
    remote_operation_id=?,remote_post_id=?,confirmed_at=?,safe_code=?,updated_ms=?
  WHERE workspace_id=? AND id=? AND phase=? AND lease_id=? AND lease_until_ms>?
  RETURNING phase
 `).bind(phase,Math.max(job.due_ms,next),operation,post,confirmed,code,now,job.workspace_id,job.id,job.phase,job.lease_id,now).first<{phase:Phase}>();
 return result?.phase??null;
}
// Internal, injected adapter runner. No HTTP activation endpoint, cron or live
// adapter exists yet; never invoke with a browser-supplied provider/approval.
export async function runExecutionJob(db:D1Database,ref:JobRef,adapter:ExecutionAdapter,storage?:TemporaryStorage,clock:()=>number=Date.now):Promise<Phase|null>{
 const job=await claimExecutionJob(db,ref,clock());
 if(!job)return null;
 let ready=false;
 try{ready=adapter.platform===job.platform&&await adapter.preflight(job);}catch{}
 if(!await leaseIsCurrent(db,job,clock()))return null;
 let outcome:ExecutionOutcome={kind:"blocked"};
 if(ready){
  try{
   outcome=job.phase==="sending"?await adapter.dispatch(job):await adapter.reconcile(job);
  }catch{outcome={kind:"unknown"};}
 }
 const phase=await settleExecutionJob(db,job,outcome,clock());
 if(phase==="confirmed"&&storage)await cleanupCompletedBatch(db,storage,job.workspace_id,job.batch_id,new Date(clock()).toISOString());
 return phase;
}
// Future recovery hook: retry deletion only for batches all of whose selected
// targets were already confirmed. No premature TTL or generic delete route.
export async function retryCompletedCleanup(db:D1Database,storage:TemporaryStorage,workspace:string,now=Date.now()){
 if(!trustedId.test(workspace)||!timestamp(now))return;
 const rows=await db.prepare(`
  SELECT id FROM publish_batches b WHERE workspace_id=? AND sealed_at IS NOT NULL
   AND media_state IN ('staged','deleting') AND expected_destinations=(SELECT count(*) FROM publish_batch_targets t WHERE t.workspace_id=b.workspace_id AND t.batch_id=b.id)
   AND NOT EXISTS(SELECT 1 FROM publish_batch_targets t WHERE t.workspace_id=b.workspace_id AND t.batch_id=b.id
      AND t.state NOT IN ('api_confirmed','manual_confirmed'))
   ORDER BY created_at,id LIMIT ?
 `).bind(workspace,LIMIT).all<{id:string}>();
 for(const row of rows.results)await cleanupCompletedBatch(db,storage,workspace,row.id,new Date(now).toISOString());
}
