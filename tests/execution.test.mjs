import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {claimExecutionJob,scanDueJobs,recoverExecutionJobs,settleExecutionJob,runExecutionJob,retryCompletedCleanup,LEASE_MS,LATE_GRACE_MS,POLL_MS} from "../src/worker/execution.ts";
const due=Date.parse("2026-12-07T11:00:00Z"),iso=new Date(due).toISOString(),hash="a".repeat(64);
function setup(){
 const sql=new DatabaseSync(":memory:");
 for(const file of ["0001_foundation.sql","0002_transient_publish.sql","0003_youtube_read.sql","0004_publication_plans.sql","0005_execution_queue.sql"])sql.exec(readFileSync(new URL("../migrations/"+file,import.meta.url),"utf8"));
 sql.exec("INSERT INTO workspaces(id,name,created_at) VALUES('one','Studio','2026-12-06'),('two','Other','2026-12-06'); INSERT INTO members VALUES('one','owner','owner'),('two','other','owner'),('one','editor','editor')");
 const db={prepare(query){let args=[];const stmt=sql.prepare(query);return {bind(...v){args=v;return this;},async first(){return stmt.get(...args)??null;},async all(){return {results:stmt.all(...args)};},async run(){return stmt.run(...args);}};}};
 const objects=new Set(),deletes=[];
 const storage={async delete(key){deletes.push(key);objects.delete(key);}};
 function batch(id,targets,workspace="one",staged=true){
  const key="pending/"+workspace+"/"+id+"/source.mp4";
  sql.prepare("INSERT INTO publish_batches(id,workspace_id,expected_destinations,temporary_object_key,media_state,created_at) VALUES(?,?,?,?,?,?)").run(id,workspace,targets.length,staged?key:null,staged?"staged":"none",iso);
  if(staged)objects.add(key);
  for(const [platform,mode] of targets)sql.prepare("INSERT INTO publish_batch_targets(workspace_id,batch_id,platform,mode) VALUES(?,?,?,?)").run(workspace,id,platform,mode);
  sql.prepare("UPDATE publish_batches SET sealed_at=? WHERE id=?").run(iso,id);
 }
 function account(platform,workspace="one"){
  const id=workspace+"-"+platform;
  sql.prepare("INSERT OR IGNORE INTO accounts(id,workspace_id,platform,external_account_id,display_name,connection_state,created_at) VALUES(?,?,?,?,?,'connected',?)").run(id,workspace,platform,"remote-"+id,"Fixture",iso);
  return id;
 }
 function job(batchId,platform,at=due,workspace="one",overrides={}){
  const id=batchId+"-"+platform,accountId=account(platform,workspace);
  const data={id,workspace,batchId,platform,accountId,remote:"remote-"+accountId,owner:workspace==="one"?"owner":"other",at,...overrides};
  sql.prepare("INSERT INTO execution_jobs(id,workspace_id,batch_id,platform,account_id,external_account_id,approved_by,approved_at,snapshot_json,snapshot_sha256,source_sha256,due_ms,next_attempt_ms,updated_ms) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(data.id,data.workspace,data.batchId,data.platform,data.accountId,data.remote,data.owner,iso,JSON.stringify({title:"Clip",caption:"Fixture"}),hash,hash,data.at,data.at,due-60000);
  return {id,workspace_id:workspace,kind:"dispatch"};
 }
 const row=id=>sql.prepare("SELECT * FROM execution_jobs WHERE id=?").get(id);
 const target=(batch,platform)=>sql.prepare("SELECT * FROM publish_batch_targets WHERE batch_id=? AND platform=?").get(batch,platform);
 const media=batch=>sql.prepare("SELECT media_state FROM publish_batches WHERE id=?").get(batch).media_state;
 return {sql,db,batch,job,account,row,target,media,objects,deletes,storage};
}
function adapter(platform,dispatch=async()=>({kind:"published",postId:"post-"+platform}),reconcile=async()=>({kind:"published",postId:"post-"+platform})){
 return {platform,async preflight(){return true;},dispatch,reconcile};
}
test("due scan is per channel and workspace; draft plans are never jobs",async()=>{
 const x=setup();try{
  x.batch("a",[["youtube","api"],["instagram","api"]]);const yt=x.job("a","youtube"),ig=x.job("a","instagram",due+86400000);
  x.batch("b",[["facebook","api"]],"two");x.job("b","facebook",due,"two");
  x.sql.prepare("INSERT INTO publication_plans(id,workspace_id,plan_json,next_planned_at,created_at,updated_at,created_by) VALUES('draft','one','{}',?,?,?,'owner')").run(iso,iso,iso);
  assert.deepEqual(await scanDueJobs(x.db,"one",due-1),[]);
  assert.deepEqual(await scanDueJobs(x.db,"one",due),[yt]);
  assert.equal(await claimExecutionJob(x.db,ig,due),null);
  assert.equal(await claimExecutionJob(x.db,{...yt,workspace_id:"two"},due),null);
  assert.deepEqual((await scanDueJobs(x.db,"two",due)).map(j=>j.id),["b-facebook"]);
 }finally{x.sql.close();}
});
test("parallel deliveries claim one lease; expired send reconciles, never dispatches twice",async()=>{
 const x=setup();try{
  x.batch("a",[["youtube","api"]]);const ref=x.job("a","youtube");
  const claims=await Promise.all([claimExecutionJob(x.db,ref,due),claimExecutionJob(x.db,ref,due)]);
  const job=claims.find(Boolean);assert.equal(claims.filter(Boolean).length,1);
  assert.equal(x.target("a","youtube").state,"uploading");
  const later=due+LEASE_MS;
  await recoverExecutionJobs(x.db,"one",later);
  assert.equal(x.row(ref.id).phase,"reconcile");
  assert.equal(await settleExecutionJob(x.db,job,{kind:"published",postId:"stale"},later),null);
  assert.equal(await claimExecutionJob(x.db,ref,later),null);
  let sends=0,reads=0;
  const result=await runExecutionJob(x.db,{...ref,kind:"reconcile"},adapter("youtube",async()=>{sends++;return {kind:"failed"};},async()=>{reads++;return {kind:"published",postId:"confirmed"};}),x.storage,()=>later);
  assert.equal(result,"confirmed");assert.equal(sends,0);assert.equal(reads,1);
  assert.equal(x.target("a","youtube").remote_post_id,"confirmed");assert.equal(x.media("a"),"deleted");
 }finally{x.sql.close();}
});
test("native/provider acceptance and ambiguous errors retain source; only last confirmed deletes",async()=>{
 const x=setup();try{
  x.batch("all",[["youtube","api"],["facebook","api"],["instagram","api"],["tiktok","manual"]]);
  const yt=x.job("all","youtube"),fb=x.job("all","facebook"),ig=x.job("all","instagram");
  let t=due;
  assert.equal(await runExecutionJob(x.db,yt,adapter("youtube",async()=>({kind:"accepted",operationId:"upload-1"})),x.storage,()=>t),"reconcile");
  assert.equal(x.media("all"),"staged");assert.equal(x.row(yt.id).remote_operation_id,"upload-1");
  assert.equal(await runExecutionJob(x.db,fb,adapter("facebook",async()=>{throw Error("network");}),x.storage,()=>t),"reconcile");
  assert.equal(await runExecutionJob(x.db,ig,adapter("instagram"),x.storage,()=>t),"confirmed");
  assert.equal(x.deletes.length,0);t+=POLL_MS;
  for(const [ref,p] of [[yt,"youtube"],[fb,"facebook"]])assert.equal(await runExecutionJob(x.db,{...ref,kind:"reconcile"},adapter(p),x.storage,()=>t),"confirmed");
  assert.equal(x.deletes.length,0);assert.equal(x.media("all"),"staged");
  x.sql.prepare("UPDATE publish_batch_targets SET state='manual_confirmed',confirmed_by='owner',confirmed_at=? WHERE batch_id='all' AND platform='tiktok'").run(iso);
  await retryCompletedCleanup(x.db,x.storage,"one",t);
  assert.equal(x.media("all"),"deleted");assert.deepEqual(x.deletes,["pending/one/all/source.mp4"]);
  await retryCompletedCleanup(x.db,x.storage,"one",t);assert.equal(x.deletes.length,1);
  assert.equal(x.sql.prepare("SELECT count(*) n FROM execution_jobs WHERE phase='confirmed'").get().n,3);
 }finally{x.sql.close();}
});
test("confirmed not-sent retry is bounded; ambiguous reconciliation never requeues",async()=>{
 const x=setup();try{
  x.batch("a",[["youtube","api"],["facebook","api"]]);const yt=x.job("a","youtube"),fb=x.job("a","facebook");
  let t=due;
  assert.equal(await runExecutionJob(x.db,yt,adapter("youtube",async()=>({kind:"not_sent",retryAfterMs:30000})),undefined,()=>t),"waiting");
  assert.equal(await claimExecutionJob(x.db,yt,t+29999),null);
  t+=30000;assert.equal(await runExecutionJob(x.db,yt,adapter("youtube"),undefined,()=>t),"confirmed");
  assert.equal(await runExecutionJob(x.db,fb,adapter("facebook",async()=>({kind:"unknown"})),undefined,()=>t),"reconcile");
  t+=POLL_MS;
  assert.equal(await runExecutionJob(x.db,{...fb,kind:"reconcile"},adapter("facebook",undefined,async()=>({kind:"not_sent"})),undefined,()=>t),"blocked");
  assert.equal(await claimExecutionJob(x.db,fb,t),null);assert.equal(x.media("a"),"staged");
 }finally{x.sql.close();}
});
test("late jobs, wrong adapter, revoked account, wrong approval and manual target are blocked",async()=>{
 const x=setup();try{
  x.batch("late",[["youtube","api"]]);const late=x.job("late","youtube");
  await recoverExecutionJobs(x.db,"one",due+LATE_GRACE_MS+1);
  assert.equal(x.row(late.id).phase,"late_review");assert.equal(await claimExecutionJob(x.db,late,due+LATE_GRACE_MS+1),null);
  x.batch("revoked",[["youtube","api"]]);const revoked=x.job("revoked","youtube");
  x.sql.exec("UPDATE accounts SET connection_state='revoked' WHERE id='one-youtube'");
  assert.equal(await claimExecutionJob(x.db,revoked,due),null);
  x.batch("wrong",[["facebook","api"]]);const wrong=x.job("wrong","facebook");
  let called=false;assert.equal(await runExecutionJob(x.db,wrong,adapter("instagram",async()=>{called=true;return {kind:"published",postId:"bad"};}),undefined,()=>due),"blocked");assert.equal(called,false);
  x.batch("manual",[["tiktok","manual"]]);assert.throws(()=>x.job("manual","tiktok"));
  x.batch("editor",[["instagram","api"]]);assert.throws(()=>x.job("editor","instagram",due,"one",{owner:"editor"}));
  x.batch("empty",[["instagram","api"]],"one",false);assert.throws(()=>x.job("empty","instagram"));
  assert.throws(()=>x.sql.exec("UPDATE execution_jobs SET due_ms=due_ms+1 WHERE id='revoked-youtube'"));
 }finally{x.sql.close();}
});
test("cleanup failure leaves durable deletion retry, not a lost post history",async()=>{
 const x=setup();try{
  x.batch("a",[["instagram","api"]]);const ref=x.job("a","instagram");
  const failure={async delete(){throw Error("storage outage");}};
  assert.equal(await runExecutionJob(x.db,ref,adapter("instagram"),failure,()=>due),"confirmed");
  assert.equal(x.media("a"),"deleting");assert.equal(x.target("a","instagram").state,"api_confirmed");
  await retryCompletedCleanup(x.db,x.storage,"one",due+POLL_MS);
  assert.equal(x.media("a"),"deleted");assert.equal(x.row(ref.id).phase,"confirmed");
 }finally{x.sql.close();}
});
