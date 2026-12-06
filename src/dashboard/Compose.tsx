import {useEffect,useRef,useState} from "react";
import {platforms,platformInfo,type Platform} from "../core/platforms.ts";
import {formatKinds,kindLabels,scheduleInfo,normalizePlan,validateFuture,toBangkokLocal,MAX_PLAN_DAYS,type FormatKind,type PlanTargetInput,type SavedPlan} from "../core/schedule.ts";
import {api,type Session} from "./api.ts";
type Props={session:Session;editing:SavedPlan|null;onSaved:()=>void;onCancel:()=>void};
type Entry={kind:FormatKind;title:string;caption:string;localTime:string};
const defaults=(p:Platform):Entry=>({kind:formatKinds[p][0],title:"",caption:"",localTime:""});
const initialEntries=()=>Object.fromEntries(platforms.map(p=>[p,defaults(p)])) as Record<Platform,Entry>;
export default function Compose({session,editing,onSaved,onCancel}:Props){
 const [file,setFile]=useState<File|null>(null),[url,setUrl]=useState(""),[chosen,setChosen]=useState<Platform[]>(editing?.targets.map(t=>t.platform)??[]);
 const [label,setLabel]=useState(editing?.label??""),[entries,setEntries]=useState(()=>{
  const result=initialEntries();for(const t of editing?.targets??[])result[t.platform]={kind:t.kind,title:t.title,caption:t.caption,localTime:t.localTime??""};return result;
 });
 const [sameTime,setSameTime]=useState(!editing),[commonTime,setCommonTime]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [sharedTitle,setSharedTitle]=useState(""),[sharedCaption,setSharedCaption]=useState("");
 const intent=useRef<string|null>(null),inFlight=useRef(false);
 useEffect(()=>{if(!file){setUrl("");return;}const local=URL.createObjectURL(file);setUrl(local);return()=>URL.revokeObjectURL(local);},[file]);
 function toggle(p:Platform){setChosen(prev=>prev.includes(p)?prev.filter(x=>x!==p):[...prev,p]);}
 function change(p:Platform,patch:Partial<Entry>){setEntries(prev=>({...prev,[p]:{...prev[p],...patch}}));}
 function selectFile(next:File|null){setError("");if(next&&(!/\.mp4$/i.test(next.name)||next.size===0)){setFile(null);setError("กรุณาเลือก MP4 ที่มีข้อมูล");return;}setFile(next);if(next&&!label.trim())setLabel(next.name.replace(/\.mp4$/i,"").slice(0,120));}
 async function save(){
  if(inFlight.current||!session.compose.canPrepare)return;inFlight.current=true;setBusy(true);setError("");
  try{
   const targets:PlanTargetInput[]=chosen.map(platform=>({platform,kind:entries[platform].kind,title:entries[platform].title,caption:entries[platform].caption,localTime:(sameTime?commonTime:entries[platform].localTime)||null}));
   const data={label,sourceName:file?.name.slice(0,255)??editing?.sourceName??"",targets};
   validateFuture(normalizePlan(data));
   intent.current??=crypto.randomUUID();
   const path=editing?"/api/v1/plans/"+editing.id:"/api/v1/plans";
   await api<{plan:SavedPlan}>(path,{method:editing?"PATCH":"POST",headers:{"Content-Type":"application/json",...(editing?{"If-Match":'"'+editing.revision+'"'}:{})},body:JSON.stringify({...data,id:intent.current})});
   onSaved();
  }catch(e){setError(e instanceof Error?e.message:"บันทึกแผนไม่สำเร็จ");}
  finally{inFlight.current=false;setBusy(false);}
 }
 if(!session.compose.canPrepare)return <section className="empty"><h2>สิทธิ์ดูข้อมูลเท่านั้น</h2><p>บัญชีนี้ไม่มีสิทธิ์จัดแผนโพสต์</p></section>;
 const minimum=toBangkokLocal(Date.now()+60000),maximum=toBangkokLocal(Date.now()+MAX_PLAN_DAYS*86400000);
 return <section className="empty compose">
 <h2>{editing?"แก้แผนเผยแพร่":"วางแผนคลิปล่วงหน้า"}</h2>
 <p className="feedback" role="status">{session.mode==="demo"?"โหมดทดลอง: บันทึกแผนในแท็บนี้เท่านั้น · ไม่อัปโหลดไฟล์และไม่ส่งโพสต์":"บันทึกแผนและวันเวลาลงฐานข้อมูลได้ แต่ยังไม่ใช่คิวเผยแพร่จริง · ไม่อัปโหลดไฟล์ · ยังไม่มีระบบส่งโพสต์อัตโนมัติ"}</p>
 <label htmlFor="plan-label">ชื่อแผน / คลิป</label><input id="plan-label" type="text" maxLength={120} value={label} disabled={busy} onChange={e=>setLabel(e.target.value)}/>
 <label htmlFor="source-video">เลือก MP4 เพื่อดูตัวอย่าง (ไม่บังคับ)</label><input id="source-video" type="file" accept=".mp4,video/mp4" disabled={busy} onChange={e=>selectFile(e.target.files?.[0]??null)}/>
 {file?<><small>{file.name} · {(file.size/1024/1024).toFixed(2)} MiB · อยู่ในเครื่องเท่านั้น</small>{url&&<video key={url} src={url} controls playsInline preload="metadata" aria-label="ตัวอย่างวิดีโอจากเครื่อง"/>}</>:editing?.sourceName?<small>ไฟล์อ้างอิงเดิม: {editing.sourceName} (ต้องเลือกไฟล์อีกครั้งก่อนการเผยแพร่จริงในอนาคต)</small>:null}
 <fieldset disabled={busy}><legend>เลือกช่องที่จะลง</legend><button type="button" className="action" onClick={()=>setChosen(chosen.length===4?[]:[...platforms])}>{chosen.length===4?"ยกเลิกเลือกทั้งหมด":"เลือกทั้ง 4 ช่อง"}</button>
 {platforms.map(p=><label className="destination" key={p}><input type="checkbox" checked={chosen.includes(p)} onChange={()=>toggle(p)}/><span>{platformInfo[p].label}<small>{scheduleInfo[p].detail}</small></span></label>)}</fieldset>
 <fieldset disabled={busy}><legend>วันเวลาเผยแพร่ที่ต้องการ · เวลาไทย UTC+7</legend><label className="destination"><input type="checkbox" checked={sameTime} onChange={e=>{if(e.target.checked)setCommonTime(entries[chosen[0]??"youtube"].localTime);else setEntries(prev=>Object.fromEntries(platforms.map(p=>[p,{...prev[p],localTime:chosen.includes(p)?commonTime:prev[p].localTime}])) as Record<Platform,Entry>);setSameTime(e.target.checked);}}/><span>ใช้วันและเวลาเดียวกันทุกช่อง</span></label>
 {sameTime&&<><label htmlFor="common-time">วันและเวลาเดียวกัน</label><input id="common-time" type="datetime-local" min={minimum} max={maximum} value={commonTime} onChange={e=>setCommonTime(e.target.value)}/></>}
 <small>เว้นวันเวลาไว้เพื่อเป็นแผนที่ยังไม่กำหนดเวลา ไม่ใช่คำสั่งโพสต์ทันที · วางแผนได้ล่วงหน้าสูงสุด {MAX_PLAN_DAYS} วันในระยะทดลอง</small></fieldset>
 {chosen.length>1&&<fieldset disabled={busy}><legend>กรอกข้อความครั้งเดียวสำหรับช่องที่เลือก</legend>
 <label htmlFor="shared-title">ชื่อร่วม</label><input id="shared-title" type="text" maxLength={100} value={sharedTitle} onChange={e=>setSharedTitle(e.target.value)}/>
 <label htmlFor="shared-caption">คำบรรยายร่วม / แฮชแท็ก</label><textarea id="shared-caption" rows={3} maxLength={2200} value={sharedCaption} onChange={e=>setSharedCaption(e.target.value)}/>
 <button className="action" type="button" disabled={!sharedTitle.trim()&&!sharedCaption.trim()} onClick={()=>setEntries(prev=>Object.fromEntries(platforms.map(p=>[p,chosen.includes(p)?{...prev[p],...(sharedTitle.trim()?{title:sharedTitle}:{}),...(sharedCaption.trim()?{caption:sharedCaption}:{})}:prev[p]])) as Record<Platform,Entry>)}>ใช้ข้อความร่วมกับทุกช่องที่เลือก</button><small>แก้ชื่อและคำบรรยายแยกแต่ละช่องด้านล่างได้เสมอ</small></fieldset>}
 {chosen.map(p=><fieldset className="target-editor" key={p} disabled={busy}><legend>{platformInfo[p].label}</legend>
 <label htmlFor={p+"-kind"}>ประเภทโพสต์</label><select id={p+"-kind"} value={entries[p].kind} onChange={e=>change(p,{kind:e.target.value as FormatKind})}>{formatKinds[p].map(k=><option key={k} value={k}>{kindLabels[k]}</option>)}</select>
 {!sameTime&&<><label htmlFor={p+"-time"}>วันและเวลา (ประเทศไทย)</label><input id={p+"-time"} type="datetime-local" min={minimum} max={maximum} value={entries[p].localTime} onChange={e=>change(p,{localTime:e.target.value})}/></>}
 <label htmlFor={p+"-title"}>ชื่อ{p==="youtube"?" (จำเป็น)":" / ชื่ออ้างอิง"}</label><input id={p+"-title"} type="text" maxLength={p==="youtube"?100:150} value={entries[p].title} onChange={e=>change(p,{title:e.target.value})}/>
 <label htmlFor={p+"-caption"}>คำบรรยาย / แฮชแท็ก</label><textarea id={p+"-caption"} rows={3} maxLength={p==="youtube"?5000:2200} value={entries[p].caption} onChange={e=>change(p,{caption:e.target.value})}/>
 </fieldset>)}
 {error&&<p className="feedback" role="alert">{error}</p>}
 <div className="notice"><strong>ไม่เก็บคลิปถาวร</strong><p>แผนนี้เก็บแค่ชื่อไฟล์อ้างอิงและรายละเอียดโพสต์ เมื่อเปิดใช้การเผยแพร่จริงจึงต้องส่งไฟล์ไปยังแพลตฟอร์มหรือพักไว้ชั่วคราว และลบหลังยืนยันครบทุกช่อง</p></div>
 <div className="account-actions"><button className="action" type="button" disabled={busy||chosen.length===0} onClick={()=>void save()}>{busy?"กำลังบันทึก…":"บันทึกแผนลงปฏิทิน"}</button>{editing&&<button className="action" disabled={busy} onClick={onCancel}>ยกเลิกแก้แผน</button>}</div>
 </section>;
}
