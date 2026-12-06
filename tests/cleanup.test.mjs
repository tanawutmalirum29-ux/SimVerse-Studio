import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {cleanupCompletedBatch} from "../src/worker/cleanup.ts";
const time="2026-12-06T00:00:00Z";
function setup(){
 const sql=new DatabaseSync(":memory:");
 for(const path of ["0001_foundation.sql","0002_transient_publish.sql"])sql.exec(readFileSync(new URL("../migrations/"+path,import.meta.url),"utf8"));
 sql.exec("INSERT INTO workspaces(id,name,created_at) VALUES('one','Studio','2026-12-06'),('two','Other','2026-12-06')");
 const DB={prepare(query){let args=[];const s=sql.prepare(query);return {bind(...v){args=v;return this;},async first(){return s.get(...args)??null;},async all(){return {results:s.all(...args)};},async run(){return s.run(...args);}};}};
 const calls=[];const store={async delete(key){calls.push(key);}};
 const batch=(id,targets,seal=true,workspace="one",staged=true,expected=targets.length)=>{
  sql.prepare("INSERT INTO publish_batches(id,workspace_id,expected_destinations,temporary_object_key,media_state,created_at) VALUES(?,?,?,?,?,?)").run(id,workspace,expected,staged?"pending/"+workspace+"/"+id+"/source.mp4":null,staged?"staged":"none",time);
  for(const [platform,mode] of targets)sql.prepare("INSERT INTO publish_batch_targets(workspace_id,batch_id,platform,mode) VALUES(?,?,?,?)").run(workspace,id,platform,mode);
  if(seal)sql.prepare("UPDATE publish_batches SET sealed_at=? WHERE id=?").run(time,id);
 };
 const confirm=(id,platform,mode="api")=>sql.prepare("UPDATE publish_batch_targets SET state=?,remote_post_id=?,confirmed_at=?,confirmed_by=? WHERE batch_id=? AND platform=?").run(mode==="api"?"api_confirmed":"manual_confirmed",mode==="api"?"remote-"+platform:null,time,mode==="manual"?"owner":null,id,platform);
 const state=id=>sql.prepare("SELECT media_state,temporary_object_key,deleted_at FROM publish_batches WHERE id=?").get(id);
 return {sql,DB,calls,store,batch,confirm,state};
}
test("only selected destinations count; all confirmed deletes bytes once and keeps history",async()=>{
 const x=setup();try{
 x.batch("a",[["youtube","api"],["instagram","api"]]);x.confirm("a","youtube");
 assert.equal(await cleanupCompletedBatch(x.DB,x.store,"one","a"),"not_eligible");
 assert.equal(x.calls.length,0);x.confirm("a","instagram");
 assert.equal(await cleanupCompletedBatch(x.DB,x.store,"one","a",time),"deleted");
 assert.deepEqual(x.calls,["pending/one/a/source.mp4"]);
 assert.equal(x.state("a").media_state,"deleted");assert.equal(x.state("a").temporary_object_key,null);assert.equal(x.state("a").deleted_at,time);
 assert.equal(x.sql.prepare("SELECT count(*) n FROM publish_batch_targets WHERE batch_id='a'").get().n,2);
 assert.equal(await cleanupCompletedBatch(x.DB,x.store,"one","a"),"not_eligible");assert.equal(x.calls.length,1);
 }finally{x.sql.close();}
});
test("pending, accepted/processing, failed, scheduled, blocked, cancelled and ambiguous targets retain file",async()=>{
 const x=setup();try{
 for(const [i,state] of ["pending","scheduled","uploading","processing","reconcile","failed","blocked","cancelled"].entries()){
  const id="b"+i;x.batch(id,[["youtube","api"],["facebook","api"]]);x.confirm(id,"youtube");
  x.sql.prepare("UPDATE publish_batch_targets SET state=? WHERE batch_id=? AND platform='facebook'").run(state,id);
  assert.equal(await cleanupCompletedBatch(x.DB,x.store,"one",id),"not_eligible");assert.equal(x.state(id).media_state,"staged");
 }
 assert.equal(x.calls.length,0);
 }finally{x.sql.close();}
});
test("manual destination requires explicit confirmation, not API status",async()=>{
 const x=setup();try{
 x.batch("m",[["youtube","api"],["tiktok","manual"]]);x.confirm("m","youtube");
 assert.equal(await cleanupCompletedBatch(x.DB,x.store,"one","m"),"not_eligible");
 assert.throws(()=>x.sql.prepare("UPDATE publish_batch_targets SET state='manual_confirmed',confirmed_at=? WHERE batch_id='m' AND platform='tiktok'").run(time));
 assert.throws(()=>x.confirm("m","tiktok","api"));
 x.confirm("m","tiktok","manual");
 assert.equal(await cleanupCompletedBatch(x.DB,x.store,"one","m"),"deleted");
 }finally{x.sql.close();}
});
test("no cleanup for unsealed, no object, wrong workspace or invalid IDs",async()=>{
 const x=setup();try{
 x.batch("u",[["youtube","api"]],false);x.confirm("u","youtube");
 x.batch("n",[["youtube","api"]],true,"one",false);x.confirm("n","youtube");
 x.batch("w",[["youtube","api"]],true,"two");x.confirm("w","youtube");
 for(const id of ["u","n","w","../w"])assert.equal(await cleanupCompletedBatch(x.DB,x.store,"one",id),"not_eligible");
 assert.equal(x.calls.length,0);
 }finally{x.sql.close();}
});
test("delete failure retries safely, completed destinations cannot regress or change",async()=>{
 const x=setup();try{
 x.batch("r",[["youtube","api"]]);x.confirm("r","youtube");
 assert.throws(()=>x.sql.exec("UPDATE publish_batch_targets SET state='pending' WHERE batch_id='r'"));
 assert.throws(()=>x.sql.exec("DELETE FROM publish_batch_targets WHERE batch_id='r'"));
 assert.throws(()=>x.sql.exec("INSERT INTO publish_batch_targets(workspace_id,batch_id,platform,mode) VALUES('one','r','instagram','api')"));
 assert.throws(()=>x.sql.exec("UPDATE publish_batches SET expected_destinations=2 WHERE id='r'"));
 assert.equal(await cleanupCompletedBatch(x.DB,{async delete(){throw Error("temporary failure");}},"one","r"),"retry_required");
 assert.equal(x.state("r").media_state,"deleting");assert.ok(x.state("r").temporary_object_key);
 assert.equal(await cleanupCompletedBatch(x.DB,x.store,"one","r"),"deleted");
 assert.throws(()=>x.sql.exec("UPDATE publish_batches SET media_state='staged',temporary_object_key='pending/one/r/source.mp4',deleted_at=NULL WHERE id='r'"));
 }finally{x.sql.close();}
});
test("cannot seal wrong destination count or insert unsafe storage key",()=>{
 const x=setup();try{
 assert.throws(()=>x.batch("bad",[["youtube","api"]],true,"one",true,2));
 assert.throws(()=>x.sql.prepare("INSERT INTO publish_batches(id,workspace_id,expected_destinations,temporary_object_key,media_state,created_at) VALUES('badkey','one',1,'other-file','staged',?)").run(time));
 }finally{x.sql.close();}
});
