import {useEffect,useRef,useState} from "react";
import {platforms,platformInfo,type Platform} from "../core/platforms.ts";
import {formatKinds,kindLabels,scheduleInfo,normalizePlan,validateFuture,toBangkokLocal,MAX_PLAN_DAYS,type FormatKind,type PlanTargetInput,type SavedPlan} from "../core/schedule.ts";
import {MAX_SHORT_SECONDS,shortDefaults,checkSourceInfo,sourceWarnings,metadataPolicy,parseHashtags,parseKeywords,finalCaption,captionCost,hashtagsIn,keywordCost,validateMetadata,type SourceInfo} from "../core/short-video.ts";
import {api,type Session} from "./api.ts";
import DraftAssistant from "./DraftAssistant.tsx";
import type {DraftSeed,DraftSuggestions} from "../core/draft-assistant.ts";
type Props={session:Session;editing:SavedPlan|null;seed:DraftSeed|null;assistantSeed:DraftSuggestions|null;onSaved:()=>void;onCancel:()=>void};
type Entry={kind:FormatKind;title:string;caption:string;hashtags:string;keywords:string;localTime:string};
const defaults=(p:Platform):Entry=>({kind:shortDefaults[p],title:"",caption:"",hashtags:"",keywords:"",localTime:""});
const initialEntries=()=>Object.fromEntries(platforms.map(p=>[p,defaults(p)])) as Record<Platform,Entry>;
type Probe={state:"loading"|"error"|"ready";info?:SourceInfo;message?:string};
function metadata(p:Platform,e:Entry){
 const hashtags=parseHashtags(e.hashtags),keywords=p==="youtube"?parseKeywords(e.keywords):[];
 const title=metadataPolicy[p].titleLabel?e.title:"";
 const caption=finalCaption(e.caption,hashtags,title);
 return {hashtags,keywords,title,caption,count:hashtagsIn(title+"\n"+caption).length};
}
function MetadataEditor({p,entry,onChange}:{p:Platform;entry:Entry;onChange:(patch:Partial<Entry>)=>void}){
 const policy=metadataPolicy[p];let preview=entry.caption,tagCount=hashtagsIn(entry.caption).length,keys=0,error="";
 try{const m=metadata(p,entry);preview=m.caption;tagCount=m.count;keys=keywordCost(m.keywords);validateMetadata(p,m.title,entry.caption,m.hashtags,m.keywords);}
 catch(e){error=e instanceof Error?e.message:"ข้อความไม่ถูกต้อง";}
 const [copied,setCopied]=useState("");
 async function copy(text:string){try{await navigator.clipboard.writeText(text);setCopied("คัดลอกแล้ว");}catch{setCopied("คัดลอกไม่ได้ กรุณาเลือกข้อความจากตัวอย่าง");}}
 return <>
 <small>{policy.detail}</small>
 {policy.titleLabel&&<><label htmlFor={p+"-title"}>{policy.titleLabel}{p==="youtube"?" (จำเป็น)":""}</label><input id={p+"-title"} type="text" maxLength={p==="youtube"?200:150} value={entry.title} onChange={e=>onChange({title:e.target.value})}/><small className="counter">{(p==="youtube"?Array.from(entry.title).length:entry.title.length)}/{p==="youtube"?100:150} ตัวอักษร</small></>}
 <label htmlFor={p+"-caption"}>{policy.captionLabel}</label><textarea id={p+"-caption"} rows={3} maxLength={policy.captionMax} value={entry.caption} onChange={e=>onChange({caption:e.target.value})}/>
 <label htmlFor={p+"-hashtags"}>แฮชแท็ก</label><input id={p+"-hashtags"} type="text" maxLength={4000} placeholder="#SimVerse #เกมจำลอง" value={entry.hashtags} onChange={e=>onChange({hashtags:e.target.value})}/>
 <small className="counter">{tagCount}/{policy.tagMax} แฮชแท็ก (รวมที่พิมพ์ในข้อความ) · แนะนำไม่เกิน {policy.tagRecommended} ที่ตรงเนื้อหา</small>
 {p==="youtube"&&<><label htmlFor="youtube-keywords">Keyword tags (คำค้น ไม่ใช่แฮชแท็ก)</label><input id="youtube-keywords" type="text" maxLength={1200} placeholder="SimVerse, เกมจำลอง" value={entry.keywords} onChange={e=>onChange({keywords:e.target.value})}/><small className="counter">{keys}/500 ตัวอักษร รวมตัวคั่นและอัญประกาศ</small></>}
 <section className="post-preview" aria-label={"ตัวอย่างข้อความ "+platformInfo[p].label}>
 <strong>ตัวอย่างข้อความที่จะใช้</strong>
 {policy.titleLabel&&entry.title&&<p className="preview-title">{entry.title}</p>}
 <p className="preview-caption">{preview||"ยังไม่ได้ใส่ข้อความ"}</p>
 <small className="counter">{captionCost(p,preview)}/{policy.captionMax} {policy.captionUnit==="bytes"?"ไบต์ UTF-8":"ตัวอักษร (UTF-16)"}</small>
 {error&&<small className="validation-error" role="status">{error}</small>}
 <div className="account-actions"><button className="action" type="button" disabled={!preview||!!error} onClick={()=>void copy(preview)}>คัดลอก{policy.captionLabel}</button>{policy.titleLabel&&<button className="action" type="button" disabled={!entry.title||!!error} onClick={()=>void copy(entry.title)}>คัดลอกชื่อ</button>}</div>
 {copied&&<small role="status">{copied}</small>}
 </section>
 </>;
}
export default function Compose({session,editing,seed,assistantSeed,onSaved,onCancel}:Props){
 const [file,setFile]=useState<File|null>(null),[url,setUrl]=useState(""),[probe,setProbe]=useState<Probe|null>(null);
 const [chosen,setChosen]=useState<Platform[]>((editing?.targets??seed?.targets)?.map(t=>t.platform)??(assistantSeed?[...platforms]:[]));
 const [label,setLabel]=useState(editing?.label??seed?.label??""),[entries,setEntries]=useState(()=>{
  const result=initialEntries();if(assistantSeed)for(const p of platforms){const t=assistantSeed[p];result[p]={...result[p],title:t.title,caption:t.caption,hashtags:t.hashtags.join(" "),keywords:t.keywords.join(", ")};}for(const t of editing?.targets??seed?.targets??[])result[t.platform]={kind:t.kind,title:t.title,caption:t.caption,hashtags:(t.hashtags??[]).join(" "),keywords:(t.keywords??[]).join(", "),localTime:t.localTime??""};return result;
 });
 const [sameTime,setSameTime]=useState(!editing),[commonTime,setCommonTime]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [sharedTitle,setSharedTitle]=useState(""),[sharedCaption,setSharedCaption]=useState(""),[sharedTags,setSharedTags]=useState("");
 const [showAssistant,setShowAssistant]=useState(false);
 function applySuggestions(values:DraftSuggestions,overwrite:boolean){setEntries(prev=>Object.fromEntries(platforms.map(p=>{const e=prev[p],s=values[p];return [p,chosen.includes(p)?{...e,title:overwrite||!e.title.trim()?s.title:e.title,caption:overwrite||!e.caption.trim()?s.caption:e.caption,hashtags:overwrite||!e.hashtags.trim()?s.hashtags.join(" "):e.hashtags,keywords:overwrite||!e.keywords.trim()?s.keywords.join(", "):e.keywords}:e];})) as Record<Platform,Entry>);setError("");}
 const intent=useRef<string|null>(null),inFlight=useRef(false),picker=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(!file){setUrl("");return;}const local=URL.createObjectURL(file);setUrl(local);return()=>URL.revokeObjectURL(local);},[file]);
 function toggle(p:Platform){setChosen(prev=>prev.includes(p)?prev.filter(x=>x!==p):[...prev,p]);}
 function change(p:Platform,patch:Partial<Entry>){setEntries(prev=>({...prev,[p]:{...prev[p],...patch}}));}
 function selectFile(next:File|null){setError("");setProbe(next?{state:"loading"}:null);if(next&&(!/\.mp4$/i.test(next.name)||next.size===0)){setFile(null);setProbe(null);setError("กรุณาเลือก MP4 ที่มีข้อมูล");if(picker.current)picker.current.value="";return;}setFile(next);if(next&&!label.trim())setLabel(next.name.replace(/\.mp4$/i,"").slice(0,120));}
 function inspect(video:HTMLVideoElement){
  try{setProbe({state:"ready",info:checkSourceInfo({durationSeconds:video.duration,width:video.videoWidth,height:video.videoHeight})});}
  catch(e){setProbe({state:"error",message:e instanceof Error?e.message:"อ่านไฟล์ไม่ได้"});}
 }
 async function save(){
  if(inFlight.current||!session.compose.canPrepare||file&&probe?.state!=="ready")return;inFlight.current=true;setBusy(true);setError("");
  try{
   const targets:PlanTargetInput[]=chosen.map(platform=>{
    const e=entries[platform],m=metadata(platform,e);
    return {platform,kind:e.kind,title:metadataPolicy[platform].titleLabel?e.title:e.title||"",caption:e.caption,hashtags:m.hashtags,...(platform==="youtube"?{keywords:m.keywords}:{}),localTime:(sameTime?commonTime:e.localTime)||null};
   });
   const sourceInfo=file?probe?.info:editing?.sourceInfo;
   const data={label,sourceName:file?.name.slice(0,255)??editing?.sourceName??"",...(sourceInfo?{sourceInfo}:{}),targets};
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
 <h2>{editing?"แก้แผนเผยแพร่":"สร้างแผน Shorts / Reels / TikTok"}</h2>
 <p className="feedback" role="status">{session.mode==="demo"?"โหมดทดลอง: บันทึกแผนในแท็บนี้เท่านั้น · ไม่อัปโหลดไฟล์และไม่ส่งโพสต์":"บันทึกแผนและวันเวลาลงฐานข้อมูลได้ แต่ยังไม่ใช่คิวเผยแพร่จริง · ไม่อัปโหลดไฟล์ · ยังไม่มีระบบส่งโพสต์อัตโนมัติ"}</p>
 <div className="short-composer">
 <div className="source-card">
 <label htmlFor="source-video">เลือกคลิป MP4 (ไม่บังคับสำหรับร่าง)</label>
 <small>คลิปสั้นไม่เกิน {MAX_SHORT_SECONDS} วินาที · แนะนำ 9:16 / 1080 × 1920</small>
 <input ref={picker} id="source-video" type="file" accept=".mp4,video/mp4" disabled={busy} onChange={e=>selectFile(e.target.files?.[0]??null)}/>
 {file?<><small>{file.name} · {(file.size/1024/1024).toFixed(2)} MiB · อยู่ในเครื่องเท่านั้น</small>
 {url&&<video key={url} src={url} controls playsInline preload="metadata" aria-label="ตัวอย่างวิดีโอจากเครื่อง" onLoadedMetadata={e=>inspect(e.currentTarget)} onError={e=>setProbe({state:"error",message:e.currentTarget.error?.code===4?"เปิด MP4 ไม่ได้: ไฟล์หรือโค้ดิดวิดีโอไม่รองรับ ลองใช้ MP4 H.264 (AVC) ใน Chrome หรือ Safari รุ่นล่าสุด":"เปิด MP4 ไม่ได้ กรุณาตรวจว่าไฟล์ไม่เสียและสามารถเล่นได้"})}/>}
 {probe?.state==="loading"&&<small role="status">กำลังตรวจความยาวและขนาดภาพ</small>}
 {probe?.state==="ready"&&probe.info&&<><strong className="media-ok" role="status">คลิปสั้นผ่านการตรวจเบื้องต้น · {probe.info.durationSeconds.toFixed(1)} วินาที · {probe.info.width} × {probe.info.height}</strong>{sourceWarnings(probe.info,chosen).map(w=><small key={w} className="validation-warning">{w}</small>)}<small>ข้อมูลจากเบราว์เซอร์เท่านั้น ยังไม่ตรวจ codec หรือสิทธิ์ของปลายทาง</small></>}
 {probe?.state==="error"&&<p className="validation-error" role="alert">{probe.message}</p>}
 <button className="action" disabled={busy} onClick={()=>{if(picker.current)picker.current.value="";selectFile(null);}}>เอาไฟล์ออก</button></>:editing?.sourceName?<small>ไฟล์อ้างอิงเดิม: {editing.sourceName} {editing.sourceInfo?" · "+editing.sourceInfo.durationSeconds.toFixed(1)+" วินาที":""} (ต้องเลือกไฟล์อีกครั้งก่อนเผยแพร่จริง)</small>:null}
 </div>
 <div className="post-settings">
 <label htmlFor="plan-label">ชื่อแผน / คลิป (ใช้ในปฏิทิน)</label><input id="plan-label" type="text" maxLength={120} value={label} disabled={busy} onChange={e=>setLabel(e.target.value)}/>
 <fieldset disabled={busy}><legend>เลือกช่องที่จะลง</legend><button type="button" className="action" onClick={()=>setChosen(chosen.length===4?[]:[...platforms])}>{chosen.length===4?"ยกเลิกเลือกทั้งหมด":"เลือกทั้ง 4 ช่อง"}</button>
 {platforms.map(p=><label className="destination" key={p}><input type="checkbox" checked={chosen.includes(p)} onChange={()=>toggle(p)}/><span>{p==="youtube"?"YouTube Shorts":p==="facebook"?"Facebook Reels":p==="instagram"?"Instagram Reels":"TikTok"}<small>{p==="tiktok"?"ต้องลงเองจนกว่าจะมี Business API ที่ได้รับอนุมัติ":scheduleInfo[p].detail}</small></span></label>)}</fieldset>
 <fieldset disabled={busy}><legend>วันเวลาเผยแพร่ที่ต้องการ · เวลาไทย UTC+7</legend><label className="destination"><input type="checkbox" checked={sameTime} onChange={e=>{if(e.target.checked)setCommonTime(entries[chosen[0]??"youtube"].localTime);else setEntries(prev=>Object.fromEntries(platforms.map(p=>[p,{...prev[p],localTime:chosen.includes(p)?commonTime:prev[p].localTime}])) as Record<Platform,Entry>);setSameTime(e.target.checked);}}/><span>ใช้วันและเวลาเดียวกันทุกช่อง</span></label>
 {sameTime&&<><label htmlFor="common-time">วันและเวลาเดียวกัน</label><input id="common-time" type="datetime-local" min={minimum} max={maximum} value={commonTime} onChange={e=>setCommonTime(e.target.value)}/></>}
 <small>เว้นวันเวลาไว้เพื่อเป็นแผนที่ยังไม่กำหนดเวลา · วางแผนได้ล่วงหน้า {MAX_PLAN_DAYS} วัน</small></fieldset>
 {chosen.length>1&&<fieldset disabled={busy}><legend>ตั้งข้อความร่วม แล้วปรับแยกตามช่อง</legend>
 <label htmlFor="shared-title">ชื่อร่วม (YouTube / Facebook)</label><input id="shared-title" type="text" maxLength={200} value={sharedTitle} onChange={e=>setSharedTitle(e.target.value)}/>
 <label htmlFor="shared-caption">แคปชั่นร่วม</label><textarea id="shared-caption" rows={3} maxLength={5000} value={sharedCaption} onChange={e=>setSharedCaption(e.target.value)}/>
 <label htmlFor="shared-tags">แฮชแท็กร่วม (เลือกคำที่เกี่ยวข้อง)</label><input id="shared-tags" type="text" maxLength={4000} placeholder="#SimVerse #เกมจำลอง" value={sharedTags} onChange={e=>setSharedTags(e.target.value)}/>
 <button className="action" type="button" disabled={!sharedTitle.trim()&&!sharedCaption.trim()&&!sharedTags.trim()} onClick={()=>setEntries(prev=>Object.fromEntries(platforms.map(p=>[p,chosen.includes(p)?{...prev[p],...(sharedTitle.trim()&&metadataPolicy[p].titleLabel?{title:sharedTitle}:{}),...(sharedCaption.trim()?{caption:sharedCaption}:{}),...(sharedTags.trim()?{hashtags:sharedTags}:{})}:prev[p]])) as Record<Platform,Entry>)}>ใช้ข้อความร่วมกับทุกช่องที่เลือก</button><small>จะไม่เติมชื่อที่ Instagram/TikTok ไม่มี และไม่เติมแฮชแท็กที่ซ้ำกับแคปชั่น</small></fieldset>}
 </div></div>
 {seed&&<p className="feedback" role="status">ใช้รายละเอียดจากแผนเดิมเท่านั้น · เลือกคลิปใหม่และวันเวลาใหม่ก่อนบันทึก</p>}
 {chosen.length>0&&<div className="assistant-toggle"><button className="action" type="button" disabled={busy} aria-expanded={showAssistant} onClick={()=>setShowAssistant(v=>!v)}>{showAssistant?"ซ่อนตัวช่วยร่าง":"ช่วยจัดร่างชื่อ แคปชั่น และแฮชแท็ก"}</button>{showAssistant&&<DraftAssistant initialTopic={label} chosen={chosen} busy={busy} onApply={applySuggestions}/>}</div>}
 <div className="target-grid">{chosen.map(p=><fieldset className="target-editor" key={p} disabled={busy}><legend>{platformInfo[p].label}</legend>
 <label htmlFor={p+"-kind"}>ประเภทโพสต์</label><select id={p+"-kind"} value={entries[p].kind} onChange={e=>change(p,{kind:e.target.value as FormatKind})}>{formatKinds[p].map(k=><option key={k} value={k}>{kindLabels[k]}</option>)}</select>
 {!sameTime&&<><label htmlFor={p+"-time"}>วันและเวลา (ประเทศไทย)</label><input id={p+"-time"} type="datetime-local" min={minimum} max={maximum} value={entries[p].localTime} onChange={e=>change(p,{localTime:e.target.value})}/></>}
 <MetadataEditor p={p} entry={entries[p]} onChange={patch=>change(p,patch)}/>
 </fieldset>)}</div>
 {error&&<p className="feedback validation-error" role="alert">{error}</p>}
 <div className="notice"><strong>ไม่เก็บคลิปถาวร</strong><p>แผนนี้เก็บแค่รายละเอียดและข้อมูลไฟล์อ้างอิง ไม่อัปโหลดคลิปจริงหรือรับรองว่าไฟล์พร้อมเผยแพร่ เมื่อระบบพร้อมจะพักไฟล์เท่าที่จำเป็นและลบหลังทุกช่องยืนยันสำเร็จ</p></div>
 <div className="account-actions"><button className="action" type="button" disabled={busy||chosen.length===0||!!file&&probe?.state!=="ready"} onClick={()=>void save()}>{busy?"กำลังบันทึก…":"บันทึกแผนลงปฏิทิน"}</button>{editing&&<button className="action" disabled={busy} onClick={onCancel}>ยกเลิกแก้แผน</button>}</div>
 </section>;
}
