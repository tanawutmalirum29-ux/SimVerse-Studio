import {platforms,type Platform} from "./platforms.ts";
import {checkSourceInfo,validateMetadata,type SourceInfo,type MetadataExtras} from "./short-video.ts";
export const PLANNING_ZONE="Asia/Bangkok";
export const MAX_PLAN_DAYS=365; // Studio planning horizon, NOT a provider API limit.
const MINUTE=60000, DAY=86400000, OFFSET=7*60*MINUTE;
export const formatKinds={
 youtube:["short","video"],facebook:["reel","video"],instagram:["reel"],tiktok:["video"]
} as const;
export type FormatKind="video"|"short"|"reel";
export const scheduleInfo:Record<Platform,{label:string;detail:string;strategy:"native_preferred"|"due_time"|"business_or_manual"}>={
 youtube:{label:"YouTube",detail:"ตั้งเวลา native ด้วย publishAt เมื่อวิดีโอ private และยังไม่เคยเผยแพร่; Shorts ขึ้นกับการจัดประเภทของ YouTube",strategy:"native_preferred"},
 facebook:{label:"Facebook Page",detail:"Page Videos/Reels มี native schedule ตาม endpoint, รุ่น API และสิทธิ์; ไม่ใช้ช่วงเวลาเดียวกันโดยปริยาย",strategy:"native_preferred"},
 instagram:{label:"Instagram",detail:"สร้าง container ใกล้เวลาโพสต์และเรียก media_publish เมื่อพร้อม; ห้ามสร้าง container ดองไว้หลายเดือน",strategy:"due_time"},
 tiktok:{label:"TikTok",detail:"Business Accounts API เมื่อได้รับอนุมัติเท่านั้น; มิฉะนั้นเป็นงานที่ต้องลงเอง",strategy:"business_or_manual"}
};
export const kindLabels:Record<FormatKind,string>={video:"วิดีโอ",short:"Shorts (รูปแบบที่ตั้งใจ)",reel:"Reels"};
export type PlanTargetInput={platform:Platform;kind:FormatKind;title:string;caption:string;localTime:string|null}&MetadataExtras;
export type PlanInput={label:string;sourceName:string;sourceInfo?:SourceInfo;targets:PlanTargetInput[]};
export type PlanTarget=PlanTargetInput&{scheduledAt:string|null};
export type PlanContent={label:string;sourceName:string;timezone:typeof PLANNING_ZONE;sourceInfo?:SourceInfo;targets:PlanTarget[]};
export type SavedPlan=PlanContent&{id:string;revision:number;createdAt:string;updatedAt:string;state:"draft_only";mediaAttached:false;publishingEnabled:false};
export class PlanValidationError extends Error{constructor(message:string){super(message);this.name="PlanValidationError";}}
const invalid=(message:string):never=>{throw new PlanValidationError(message);};
function object(value:unknown):Record<string,unknown>{
 if(value===null||typeof value!=="object"||Array.isArray(value))return invalid("ข้อมูลแผนไม่ถูกต้อง");
 return value as Record<string,unknown>;
}
function bounded(value:unknown,max:number,label:string,required=false):string{
 if(typeof value!=="string"||value.length>max||/\u0000/.test(value)||required&&!value.trim())return invalid(label+" ไม่ถูกต้องหรือยาวเกิน "+max+" ตัวอักษร");
 return value.trim();
}
export function bangkokLocalToUtc(local:string):string{
 const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
 if(!m)return invalid("วันและเวลาไม่ถูกต้อง (เวลาไทย)");
 const [year,month,day,hour,minute]=m.slice(1).map(Number);
 if(year<2020||year>9998||month<1||month>12||day<1||day>31||hour>23||minute>59)return invalid("วันและเวลาไม่ถูกต้อง (เวลาไทย)");
 const date=new Date(Date.UTC(year,month-1,day,hour,minute));
 if(date.toISOString().slice(0,16)!==local)return invalid("ไม่มีวันที่นี้ในปฏิทิน");
 return new Date(date.getTime()-OFFSET).toISOString();
}
export function toBangkokLocal(ms:number):string{return new Date(ms+OFFSET).toISOString().slice(0,16);}
export function normalizePlan(raw:unknown):PlanContent{
 const input=object(raw);
 const label=bounded(input.label,120,"ชื่อแผน",true),sourceName=bounded(input.sourceName??"",255,"ชื่อไฟล์อ้างอิง");
 if(!Array.isArray(input.targets)||input.targets.length<1||input.targets.length>4)return invalid("เลือกอย่างน้อย 1 และไม่เกิน 4 แพลตฟอร์ม");
 let sourceInfo:SourceInfo|undefined;
 if(input.sourceInfo!==undefined){try{sourceInfo=checkSourceInfo(input.sourceInfo);}catch(error){return invalid(error instanceof Error?error.message:"ข้อมูลวิดีโอไม่ถูกต้อง");}if(!sourceName)return invalid("ต้องมีชื่อไฟล์อ้างอิง");}
 const seen=new Set<Platform>();
 const targets=input.targets.map(value=>{
  const t=object(value);
  if(!platforms.includes(t.platform as Platform))return invalid("แพลตฟอร์มไม่ถูกต้อง");
  const platform=t.platform as Platform;
  if(seen.has(platform))return invalid("เลือกแต่ละแพลตฟอร์มได้ครั้งเดียว");seen.add(platform);
  if(!(formatKinds[platform] as readonly unknown[]).includes(t.kind))return invalid("ประเภทวิดีโอไม่ตรงกับแพลตฟอร์ม");
  const kind=t.kind as FormatKind,title=bounded(t.title,platform==="youtube"?200:150,"ชื่อโพสต์",platform==="youtube"),caption=bounded(t.caption,platform==="youtube"?5000:2200,"คำบรรยาย");
  let extras:MetadataExtras;
  try{extras=validateMetadata(platform,title,caption,t.hashtags,t.keywords);}catch(error){return invalid(error instanceof Error?error.message:"ข้อมูลโพสต์ไม่ถูกต้อง");}
  if(t.localTime!==null&&typeof t.localTime!=="string")return invalid("วันเวลาของปลายทางไม่ถูกต้อง");
  const localTime=t.localTime as string|null;
  return {platform,kind,title,caption,...extras,localTime,scheduledAt:localTime===null?null:bangkokLocalToUtc(localTime)};
 });
 return {label,sourceName,timezone:PLANNING_ZONE,...(sourceInfo?{sourceInfo}:{}),targets:targets.sort((a,b)=>platforms.indexOf(a.platform)-platforms.indexOf(b.platform))};
}
export function validateFuture(plan:PlanContent,now=Date.now()){
 for(const t of plan.targets)if(t.scheduledAt!==null){
  const when=Date.parse(t.scheduledAt);
  if(when<=now)return invalid("เวลาที่ตั้งต้องอยู่ในอนาคต: "+scheduleInfo[t.platform].label);
  if(when>now+MAX_PLAN_DAYS*DAY)return invalid("วางแผนได้ล่วงหน้าไม่เกิน "+MAX_PLAN_DAYS+" วัน (ข้อจำกัดของ Studio ระยะทดลอง)");
 }
}
export function nextPlannedAt(plan:PlanContent):string|null{
 return plan.targets.flatMap(t=>t.scheduledAt?[t.scheduledAt]:[]).sort()[0]??null;
}
// Pure future executor guard. This is not called by any live queue. A draft plan
// can NEVER become runnable just because its date arrives. All flags must come
// from independently verified server records, never from plan JSON or browser.
export type ExecutionReadiness={
 approved:boolean;sourceDurable:boolean;adapterReady:boolean;permissionVerified:boolean;
 unattendedCredentials:boolean;nativeScheduleVerified:boolean;tiktokBusinessApproved:boolean;
 remoteState:"not_started"|"native_scheduled"|"processing"|"unknown"|"confirmed";
};
export type DispatchDecision="draft_only"|"blocked"|"manual_required"|"await_owner"|"native_prepare"|"wait_until_due"|"dispatch_due"|"late_review"|"reconcile"|"complete";
export function decideDispatch(target:PlanTarget,ready:ExecutionReadiness,now=Date.now(),lateGraceMs=15*MINUTE):DispatchDecision{
 if(!ready.approved)return "draft_only";
 // Remote operations are never dispatched a second time; poll/reconcile instead.
 if(ready.remoteState==="confirmed")return "complete";
 if(ready.remoteState!=="not_started")return "reconcile";
 if(target.platform==="tiktok"&&!ready.tiktokBusinessApproved)return "manual_required";
 if(!ready.sourceDurable||!ready.adapterReady||!ready.permissionVerified)return "blocked";
 if(target.scheduledAt===null)return "await_owner"; // immediate send needs an explicit separate command
 if(!ready.unattendedCredentials)return "blocked";
 const due=Date.parse(target.scheduledAt);
 if(!Number.isFinite(due))return "blocked";
 if(now-due>lateGraceMs)return "late_review"; // do not silently release missed jobs
 if(due>now)return scheduleInfo[target.platform].strategy==="native_preferred"&&ready.nativeScheduleVerified?"native_prepare":"wait_until_due";
 return "dispatch_due";
}
