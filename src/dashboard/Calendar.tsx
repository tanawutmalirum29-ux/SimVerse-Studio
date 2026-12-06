import {useEffect,useRef,useState} from "react";
import {api,type Session} from "./api.ts";
import {kindLabels,scheduleInfo,toBangkokLocal,type SavedPlan,type PlanTarget} from "../core/schedule.ts";
import {manualPostText} from "../core/draft-assistant.ts";
function PostText({target}:{target:PlanTarget}){const [notice,setNotice]=useState("");let text;try{text=manualPostText(target);}catch(e){return <small className="validation-error">ข้อความเดิมต้องแก้ให้ตรงเกณฑ์ก่อนคัดลอก</small>;}async function copy(value:string){try{await navigator.clipboard.writeText(value);setNotice("คัดลอกแล้ว");}catch{setNotice("คัดลอกไม่ได้ เลือกข้อความด้านบนได้เอง");}}return <div className="post-preview handoff-text"><small>ข้อความสำหรับนำไปลงเอง · ยังไม่ยืนยันการเผยแพร่</small>{text.title&&<><strong>{text.title}</strong><button className="action" onClick={()=>void copy(text.title)}>คัดลอกชื่อ</button></>}<p className="preview-caption">{text.caption||"ไม่มีคำบรรยาย"}</p><button className="action" disabled={!text.caption} onClick={()=>void copy(text.caption)}>คัดลอกแคปชั่น</button>{text.keywords.length>0&&<><small>คำค้น: {text.keywords.join(", ")}</small><button className="action" onClick={()=>void copy(text.keywords.join(", "))}>คัดลอกคำค้น YouTube</button></>}{notice&&<small role="status">{notice}</small>}</div>;}
export default function Calendar({session,onEdit,onReuse}:{session:Session;onEdit:(plan:SavedPlan)=>void;onReuse:(plan:SavedPlan)=>void}){
 const [plans,setPlans]=useState<SavedPlan[]>([]),[cursor,setCursor]=useState<string|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(""),[error,setError]=useState("");
 const active=useRef(false);
 const [expanded,setExpanded]=useState<string|null>(null);
 async function load(before?:string){
  if(active.current)return;active.current=true;setLoading(true);setError("");
  try{const res=await api<{items:SavedPlan[];nextCursor:string|null}>("/api/v1/plans"+(before?"?before="+encodeURIComponent(before):""));
   setPlans(prev=>before?[...prev,...res.items.filter(p=>!prev.some(x=>x.id===p.id))]:res.items);setCursor(res.nextCursor);
  }catch(e){setError(e instanceof Error?e.message:"โหลดปฏิทินไม่สำเร็จ");}
  finally{active.current=false;setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 async function remove(plan:SavedPlan){
  if(busy||!window.confirm("ลบแผน "+plan.label+"? จะลบเฉพาะข้อมูลแผน ไม่ลบคลิปหรือโพสต์บนโซเชียล"))return;
  setBusy(plan.id);setError("");
  try{await api("/api/v1/plans/"+plan.id,{method:"DELETE",headers:{"If-Match":'"'+plan.revision+'"'}});await load();}
  catch(e){setError(e instanceof Error?e.message:"ลบแผนไม่สำเร็จ");}finally{setBusy("");}
 }
 const items=plans.flatMap(plan=>plan.targets.map(target=>({plan,target}))).sort((a,b)=>(a.target.scheduledAt??"9999").localeCompare(b.target.scheduledAt??"9999")||a.plan.id.localeCompare(b.plan.id));
 const grouped=new Map<string,typeof items>();
 for(const item of items){const date=item.target.localTime?.slice(0,10)??"ยังไม่กำหนดวัน";grouped.set(date,[...(grouped.get(date)??[]),item]);}
 const now=toBangkokLocal(Date.now());
 return <section className="empty">
 <h2>ปฏิทินแผนคอนเทนต์</h2><p>{session.mode==="demo"?"แผนทดลองในแท็บนี้ · เวลาไทย · ไม่มีการส่งไฟล์หรือโพสต์จริง":"บันทึกแผนหลายคลิปและหลายช่องได้ · เวลาไทย · ทุกรายการยังไม่ส่งไฟล์และไม่เผยแพร่อัตโนมัติ"}</p>
 <button className="action" disabled={loading||!!busy} onClick={()=>void load()}>โหลดแผนล่าสุด</button>
 {error&&<p role="alert">{error}</p>}{loading&&!plans.length?<p role="status">กำลังโหลด…</p>:!items.length?<p>ยังไม่มีแผน ไปที่สร้างโพสต์เพื่อเริ่มวางแผน</p>:Array.from(grouped.entries()).map(([date,list])=><section key={date} className="calendar-day"><h3>{date}</h3>{list.map(({plan,target})=><article key={plan.id+":"+target.platform} className="calendar-entry">
 <div><strong>{plan.label}</strong><small>{scheduleInfo[target.platform].label} · {kindLabels[target.kind]} · {target.localTime?.slice(11)??"ยังไม่กำหนดเวลา"}</small><small>{target.localTime&&target.localTime<=now?"เลยเวลาที่วางแผน — ยังไม่เผยแพร่":"แผนเท่านั้น — ยังไม่มีไฟล์พร้อมส่ง"}</small>{target.title&&<small>{target.title}</small>}{plan.sourceInfo&&<small>ไฟล์อ้างอิง {plan.sourceInfo.durationSeconds.toFixed(1)} วินาที · {plan.sourceInfo.width} × {plan.sourceInfo.height} (ยังไม่อัปโหลด)</small>}{!!target.hashtags?.length&&<small>{target.hashtags.join(" ")}</small>}</div>
 {session.compose.canPrepare&&<div className="account-actions"><button className="action" aria-expanded={expanded===plan.id+":"+target.platform} disabled={loading||!!busy} onClick={()=>setExpanded(prev=>prev===plan.id+":"+target.platform?null:plan.id+":"+target.platform)}>ดูข้อความโพสต์</button><button className="action" disabled={loading||!!busy} onClick={()=>onReuse(plan)}>ใช้เป็นต้นแบบคลิปใหม่</button><button className="action" disabled={loading||!!busy} onClick={()=>onEdit(plan)}>แก้แผน</button><button className="action" disabled={loading||!!busy} onClick={()=>void remove(plan)}>{busy===plan.id?"กำลังลบ…":"ลบแผน"}</button></div>}
 {expanded===plan.id+":"+target.platform&&session.compose.canPrepare&&<PostText key={plan.id+":"+target.platform+":"+plan.revision} target={target}/>}
 </article>)}</section>)}
 {cursor&&<button className="action" disabled={loading||!!busy} onClick={()=>void load(cursor)}>โหลดแผนเพิ่มเติม</button>}
 <small>แสดงตามวันที่จากแผนที่โหลดแล้ว ({plans.length} แผน)</small>
 </section>;
}
