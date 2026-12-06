import {normalizePlan,validateFuture,type SavedPlan} from "../core/schedule.ts";
// Per-tab metadata only. Files remain File objects in Compose, never stored or
// sent to the network. No fake provider tokens, account names or post results.
const KEY="simverse-studio-demo-plans-v1",LIMIT=40,MAX_PLANS=100;
function read():SavedPlan[]{
 try{const value=JSON.parse(sessionStorage.getItem(KEY)??"[]");return Array.isArray(value)?value:[];}catch{return [];}
}
function write(plans:SavedPlan[]){
 try{sessionStorage.setItem(KEY,JSON.stringify(plans));}catch{throw Error("บันทึกแผนทดลองไม่ได้: พื้นที่จัดเก็บของแท็บไม่พร้อม");}
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function demoApi<T>(path:string,init?:RequestInit):T {
 const url=new URL(path,location.origin),method=(init?.method??"GET").toUpperCase();
 if(url.origin!==location.origin)throw Error("ไม่อนุญาตส่งข้อมูลออกจากหน้าทดลอง");
 const plans=read();
 if(url.pathname==="/api/v1/plans"&&method==="GET"){
  const cursor=url.searchParams.get("before"),ordered=plans.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
  const index=cursor===null?-1:ordered.findIndex(p=>p.id===cursor);if(cursor!==null&&index<0)throw Error("ไม่พบแผน");
  const items=ordered.slice(index+1,index+1+LIMIT);
  return {items,nextCursor:ordered.length>index+1+LIMIT?items[items.length-1].id:null,publishingEnabled:false} as T;
 }
 if(url.pathname==="/api/v1/plans"&&method==="POST"){
  if(typeof init?.body!=="string")throw Error("ข้อมูลแผนไม่ถูกต้อง");
  const raw=JSON.parse(init.body),plan=normalizePlan(raw);
  if(typeof raw.id!=="string"||!uuid.test(raw.id))throw Error("รหัสแผนไม่ถูกต้อง");
  const prior=plans.find(p=>p.id===raw.id);
  if(prior){
   const {label,sourceName,timezone,sourceInfo,targets}=prior;
   if(JSON.stringify({label,sourceName,timezone,...(sourceInfo?{sourceInfo}:{}),targets})!==JSON.stringify(plan))throw Error("รหัสแผนถูกใช้แล้ว");
   return {plan:prior} as T;
  }
  validateFuture(plan);
  if(plans.length>=MAX_PLANS)throw Error("โหมดทดลองรองรับไม่เกิน 100 แผนต่อแท็บ");
  const now=new Date().toISOString();
  const saved:SavedPlan={...plan,id:raw.id,revision:1,createdAt:now,updatedAt:now,state:"draft_only",mediaAttached:false,publishingEnabled:false};
  write([...plans,saved]);return {plan:saved} as T;
 }
 const match=/^\/api\/v1\/plans\/([0-9a-f-]+)$/.exec(url.pathname);
 if(match&&(method==="PATCH"||method==="DELETE")){
  const old=plans.find(p=>p.id===match[1]);if(!old)throw Error("ไม่พบแผน");
  if(new Headers(init?.headers).get("If-Match")!=='"'+old.revision+'"')throw Error("แผนถูกแก้ไขแล้ว กรุณาโหลดใหม่");
  if(method==="DELETE"){write(plans.filter(p=>p.id!==old.id));return {deleted:true} as T;}
  if(typeof init?.body!=="string")throw Error("ข้อมูลแผนไม่ถูกต้อง");
  const plan=normalizePlan(JSON.parse(init.body));validateFuture(plan);
  const saved:SavedPlan={...old,...plan,revision:old.revision+1,updatedAt:new Date().toISOString()};
  write(plans.map(p=>p.id===old.id?saved:p));return {plan:saved} as T;
 }
 throw Error("โหมดทดลองไม่เชื่อมต่อบัญชีหรือเผยแพร่จริง");
}
