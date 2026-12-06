import test from "node:test";
import assert from "node:assert/strict";
import {bangkokLocalToUtc,toBangkokLocal,normalizePlan,validateFuture,nextPlannedAt,decideDispatch} from "../src/core/schedule.ts";
const now=Date.parse("2026-12-06T10:00:00Z"),future="2026-12-08T18:00";
const target=(platform,kind,localTime=future)=>({platform,kind,title:"Clip",caption:"Caption",localTime});
const plan=(targets)=>normalizePlan({label:"Stock clip",sourceName:"file.mp4",targets});
test("Thai midnight, leap date and invalid times are strict",()=>{
 assert.equal(bangkokLocalToUtc("2026-12-07T00:15"),"2026-12-06T17:15:00.000Z");
 assert.equal(toBangkokLocal(Date.parse("2026-12-06T17:15:00Z")),"2026-12-07T00:15");
 assert.equal(bangkokLocalToUtc("2028-02-29T23:59"),"2028-02-29T16:59:00.000Z");
 for(const bad of ["2027-02-29T12:00","2026-12-01T24:00","2026-12-01T12:60","2026-12-01T12:00Z","2026-12-01"])assert.throws(()=>bangkokLocalToUtc(bad));
});
test("four targets independently scheduled, ordered, and no client authorization flags",()=>{
 const value=plan([target("tiktok","video"),target("instagram","reel","2026-12-09T18:00"),target("youtube","short"),target("facebook","reel",null)]);
 validateFuture(value,now);
 assert.deepEqual(value.targets.map(t=>t.platform),["youtube","facebook","instagram","tiktok"]);
 assert.equal(nextPlannedAt(value),"2026-12-08T11:00:00.000Z");
 assert.equal(value.targets[1].scheduledAt,null);assert.equal(value.timezone,"Asia/Bangkok");
 assert.throws(()=>plan([target("youtube","reel")]));assert.throws(()=>plan([target("youtube","short"),target("youtube","video")]));assert.throws(()=>plan([]));
 assert.throws(()=>validateFuture(plan([target("youtube","short","2026-12-06T16:00")]),now));
 assert.throws(()=>validateFuture(plan([target("youtube","short","2028-01-01T00:00")]),now));
});
test("dispatch strategy never treats a date or draft as approval",()=>{
 const [yt,fb,ig,tt]=plan([target("youtube","short"),target("facebook","video"),target("instagram","reel"),target("tiktok","video")]).targets;
 const ready={approved:true,sourceDurable:true,adapterReady:true,permissionVerified:true,unattendedCredentials:true,nativeScheduleVerified:true,tiktokBusinessApproved:false,remoteState:"not_started"};
 const due=Date.parse(yt.scheduledAt);
 assert.equal(decideDispatch(yt,{...ready,approved:false},due),"draft_only");
 for(const flag of ["sourceDurable","adapterReady","permissionVerified","unattendedCredentials"])assert.equal(decideDispatch(yt,{...ready,[flag]:false},now),"blocked");
 assert.equal(decideDispatch(yt,ready,now),"native_prepare");assert.equal(decideDispatch(fb,{...ready,nativeScheduleVerified:false},now),"wait_until_due");
 assert.equal(decideDispatch(ig,ready,now),"wait_until_due");
 assert.equal(decideDispatch(tt,ready,due),"manual_required");assert.equal(decideDispatch(tt,{...ready,tiktokBusinessApproved:true},due),"dispatch_due");
 for(const remoteState of ["native_scheduled","processing","unknown"])assert.equal(decideDispatch(yt,{...ready,remoteState},due),"reconcile");
 assert.equal(decideDispatch(yt,{...ready,remoteState:"confirmed"},due),"complete");
 assert.equal(decideDispatch(ig,ready,due-1),"wait_until_due");assert.equal(decideDispatch(ig,ready,due),"dispatch_due");assert.equal(decideDispatch(ig,ready,due+16*60000),"late_review");
 assert.equal(decideDispatch({...yt,scheduledAt:null},ready,now),"await_owner");
});
