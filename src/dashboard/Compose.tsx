import {useEffect,useState} from "react";
import {platforms,platformInfo,type Platform} from "../core/platforms.ts";
import type {Session} from "./api.ts";

export default function Compose({session}:{session:Session}) {
  const [file,setFile]=useState<File|null>(null);
  const [url,setUrl]=useState("");
  const [chosen,setChosen]=useState<Platform[]>([]);
  const [title,setTitle]=useState("");
  const [caption,setCaption]=useState("");
  const [error,setError]=useState("");
  useEffect(()=>{
    if(!file){setUrl("");return;}
    const local=URL.createObjectURL(file);
    setUrl(local);
    return ()=>URL.revokeObjectURL(local);
  },[file]);
  function selectFile(next:File|null){
    setError("");
    if(next&&(!/\.mp4$/i.test(next.name)||next.size===0)){setFile(null);setError("กรุณาเลือกวิดีโอ MP4 ที่มีข้อมูล");return;}
    setFile(next);
  }
  function toggle(p:Platform){setChosen(prev=>prev.includes(p)?prev.filter(x=>x!==p):[...prev,p]);}
  if(!session.compose.canPrepare)return <section className="empty"><h2>สิทธิ์ดูข้อมูลเท่านั้น</h2><p>บัญชีนี้ยังไม่มีสิทธิ์เตรียมโพสต์</p></section>;
  return <section className="empty compose">
    <h2>สร้างโพสต์จากไฟล์ในอุปกรณ์</h2>
    <p>ดาวน์โหลด MP4 จาก SimVerse เอง แล้วเลือกไฟล์ที่นี่ ไม่ต้องสร้างคลังคลิปหรือเชื่อมระบบเกม</p>
    <p className="feedback" role="status">ระยะทดลอง: ไฟล์และแบบฟอร์มอยู่ในแท็บนี้เท่านั้น ยังไม่ส่งไปเซิร์ฟเวอร์ และจะหายเมื่อปิดหรือรีโหลดหน้า</p>
    <label htmlFor="source-video">ไฟล์วิดีโอ MP4</label>
    <input id="source-video" type="file" accept=".mp4,video/mp4" onChange={e=>selectFile(e.target.files?.[0]??null)}/>
    {error&&<p role="alert">{error}</p>}
    {file&&<><p>{file.name} · {(file.size/1024/1024).toFixed(2)} MiB</p>{url&&<video key={url} src={url} controls playsInline preload="metadata" aria-label="ตัวอย่างวิดีโอจากเครื่อง"/>}</>}
    <fieldset><legend>เลือกปลายทาง (เตรียมแบบร่างเท่านั้น)</legend>{platforms.map(p=><label className="destination" key={p}><input type="checkbox" checked={chosen.includes(p)} onChange={()=>toggle(p)}/><span>{platformInfo[p].label}<small>ยังไม่ได้เชื่อมบัญชี{p==="tiktok"?" · อาจต้องเผยแพร่เอง":""}</small></span></label>)}</fieldset>
    <label htmlFor="post-title">ชื่อคลิป</label><input id="post-title" type="text" value={title} onChange={e=>setTitle(e.target.value)}/>
    <label htmlFor="post-caption">คำบรรยาย / แฮชแท็ก</label><textarea id="post-caption" rows={4} value={caption} onChange={e=>setCaption(e.target.value)}/>
    <div className="notice"><strong>การจัดการไฟล์อัตโนมัติเมื่อระบบเผยแพร่พร้อม</strong><p>พักไฟล์ชั่วคราวเท่าที่จำเป็น ลบเมื่อปลายทางที่เลือกทั้งหมดเผยแพร่สำเร็จ (หรือเจ้าของยืนยันโพสต์เอง) หากมีช่องล้มเหลวหรือยังไม่แน่นอนจะเก็บไว้เพื่อแก้ไข โดยไม่ลบไฟล์ในเครื่องหรือโพสต์บนโซเชียล</p></div>
    <p>เลือกแล้ว {chosen.length} ช่อง · {file?"มีไฟล์พร้อมเตรียม":"ยังไม่ได้เลือกไฟล์"}</p>
    <button className="action" disabled type="button">เผยแพร่ — ยังไม่เชื่อม API</button>
  </section>;
}
