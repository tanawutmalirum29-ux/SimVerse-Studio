import type {Env} from "./bindings.ts";
import type {Membership} from "./auth.ts";
import {fail,json} from "./http.ts";
import {normalizePlan,validateFuture,nextPlannedAt,PlanValidationError,type PlanContent,type SavedPlan} from "../core/schedule.ts";
const LIMIT=40,MAX_BYTES=48000;
type Row={id:string;revision:number;plan_json:string;created_at:string;updated_at:string};
const columns="id,revision,plan_json,created_at,updated_at";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function db(env:Env){if(!env.DB)fail(503,"SETUP_REQUIRED","ยังไม่ได้ตั้งค่าฐานข้อมูล");return env.DB;}
function canEdit(member:Membership){if(member.role==="viewer")fail(403,"FORBIDDEN","บัญชีนี้ไม่มีสิทธิ์แก้แผนโพสต์");}
function validId(id:unknown):string{if(typeof id!=="string"||!uuid.test(id))fail(400,"INVALID_PLAN_ID","รหัสแผนไม่ถูกต้อง");return id;}
function view(row:Row):SavedPlan{
 const plan=JSON.parse(row.plan_json) as PlanContent;
 return {...plan,id:row.id,revision:row.revision,createdAt:row.created_at,updatedAt:row.updated_at,state:"draft_only",mediaAttached:false,publishingEnabled:false};
}
async function body(request:Request):Promise<Record<string,unknown>>{
 if(request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()!=="application/json")fail(415,"INVALID_CONTENT_TYPE","รองรับ JSON เท่านั้น");
 if(!request.body)fail(400,"INVALID_PLAN","ไม่มีข้อมูลแผน");
 const reader=request.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});let total=0,text="";
 try{
  while(true){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>MAX_BYTES){try{await reader.cancel();}catch{}fail(413,"PLAN_TOO_LARGE","ข้อมูลแผนใหญ่เกินกำหนด");}text+=decoder.decode(part.value,{stream:true});}
  text+=decoder.decode();
 }finally{reader.releaseLock();}
 try{const value=JSON.parse(text);if(value&&typeof value==="object"&&!Array.isArray(value))return value;}catch{}
 return fail(400,"INVALID_PLAN","ข้อมูลแผนไม่ถูกต้อง");
}
function normalized(raw:unknown){try{return normalizePlan(raw);}catch(error){if(error instanceof PlanValidationError)fail(422,"INVALID_PLAN",error.message);throw error;}}
function future(plan:PlanContent){try{validateFuture(plan);}catch(error){if(error instanceof PlanValidationError)fail(422,"INVALID_SCHEDULE",error.message);throw error;}}
async function get(env:Env,member:Membership,id:string){
 return db(env).prepare("SELECT "+columns+" FROM publication_plans WHERE workspace_id=? AND id=?").bind(member.id,id).first<Row>();
}
export async function listPlans(env:Env,member:Membership,url:URL){
 const cursor=url.searchParams.get("before");let rows:Row[];
 if(cursor!==null){
  const prev=await get(env,member,validId(cursor));if(!prev)fail(404,"NOT_FOUND","ไม่พบแผน");
  rows=(await db(env).prepare("SELECT "+columns+" FROM publication_plans WHERE workspace_id=? AND (created_at<? OR (created_at=? AND id<?)) ORDER BY created_at DESC,id DESC LIMIT ?").bind(member.id,prev.created_at,prev.created_at,prev.id,LIMIT+1).all<Row>()).results;
 }else rows=(await db(env).prepare("SELECT "+columns+" FROM publication_plans WHERE workspace_id=? ORDER BY created_at DESC,id DESC LIMIT ?").bind(member.id,LIMIT+1).all<Row>()).results;
 return json({items:rows.slice(0,LIMIT).map(view),nextCursor:rows.length>LIMIT?rows[LIMIT-1].id:null,publishingEnabled:false});
}
export async function createPlan(request:Request,env:Env,member:Membership,subject:string){
 canEdit(member);const input=await body(request),id=validId(input.id),plan=normalized(input),encoded=JSON.stringify(plan);
 if(encoded.length>40000)fail(413,"PLAN_TOO_LARGE","ข้อมูลแผนใหญ่เกินกำหนด");
 const existing=await get(env,member,id);
 if(existing){if(existing.plan_json!==encoded)fail(409,"PLAN_ID_CONFLICT","รหัสแผนถูกใช้แล้ว กรุณาเปิดรายการเดิม");return json({plan:view(existing)},200);}
 future(plan);
 const now=new Date().toISOString();
 // The single row is the atomic draft snapshot. No source bytes, jobs, approval
 // flags, provider credentials or external account IDs may be supplied here.
 const row=await db(env).prepare(`
  INSERT INTO publication_plans(id,workspace_id,plan_json,next_planned_at,created_at,updated_at,created_by)
  VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING `+columns).bind(id,member.id,encoded,nextPlannedAt(plan),now,now,subject).first<Row>();
 if(row)return json({plan:view(row)},201);
 const raced=await get(env,member,id);
 if(raced&&raced.plan_json===encoded)return json({plan:view(raced)},200);
 return fail(409,"PLAN_ID_CONFLICT","บันทึกแผนไม่ได้เนื่องจากรหัสซ้ำ");
}
function revision(request:Request):number{
 const header=request.headers.get("If-Match");
 if(!header||!/^"[1-9]\d{0,8}"$/.test(header))fail(428,"REVISION_REQUIRED","กรุณาเปิดแผนล่าสุดก่อนแก้ไข");
 return Number(header.slice(1,-1));
}
export async function updatePlan(request:Request,env:Env,member:Membership,id:string){
 canEdit(member);validId(id);const rev=revision(request);
 const prior=await get(env,member,id);if(!prior)fail(404,"NOT_FOUND","ไม่พบแผน");
 if(prior.revision!==rev)fail(409,"REVISION_CONFLICT","แผนถูกแก้ไขแล้ว กรุณาโหลดใหม่");
 const plan=normalized(await body(request));future(plan);
 const encoded=JSON.stringify(plan);if(encoded.length>40000)fail(413,"PLAN_TOO_LARGE","ข้อมูลแผนใหญ่เกินกำหนด");
 const row=await db(env).prepare("UPDATE publication_plans SET plan_json=?,next_planned_at=?,revision=revision+1,updated_at=? WHERE workspace_id=? AND id=? AND revision=? RETURNING "+columns).bind(encoded,nextPlannedAt(plan),new Date().toISOString(),member.id,id,rev).first<Row>();
 if(!row)fail(409,"REVISION_CONFLICT","แผนถูกแก้ไขแล้ว กรุณาโหลดใหม่");
 return json({plan:view(row)});
}
export async function deletePlan(request:Request,env:Env,member:Membership,id:string){
 canEdit(member);validId(id);const rev=revision(request);
 const prior=await get(env,member,id);if(!prior)fail(404,"NOT_FOUND","ไม่พบแผน");
 const removed=await db(env).prepare("DELETE FROM publication_plans WHERE workspace_id=? AND id=? AND revision=? RETURNING id").bind(member.id,id,rev).first<{id:string}>();
 if(!removed)fail(409,"REVISION_CONFLICT","แผนถูกแก้ไขแล้ว กรุณาโหลดใหม่");
 return json({deleted:true});
}
