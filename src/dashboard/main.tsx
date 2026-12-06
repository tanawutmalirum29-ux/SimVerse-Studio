import React,{useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {platforms,platformInfo} from "../core/platforms.ts";
import {api,type Session} from "./api.ts";
import Compose from "./Compose.tsx";
import Calendar from "./Calendar.tsx";
import type {SavedPlan} from "../core/schedule.ts";
import DraftAssistant from "./DraftAssistant.tsx";
import {reusePlan,type DraftSeed,type DraftSuggestions} from "../core/draft-assistant.ts";
import YouTubeAccount from "./YouTubeAccount.tsx";
import "./styles.css";
const pages=[
 ["ภาพรวม","ตรวจสอบสถานะช่องและงานทั้งหมด"],["สร้างโพสต์","Shorts / Reels / TikTok · คลิปไม่เกิน 90 วินาที"],["ปฏิทิน","กำหนดเวลาเผยแพร่และติดตามคิว"],
 ["ประวัติการโพสต์","สถานะรายช่องและลิงก์โพสต์ ไม่มีคลังวิดีโอ"],["คอมเมนต์","จัดการความคิดเห็นเฉพาะสิทธิ์ที่ได้รับ"],["ข้อความ","ข้อความ Facebook และ Instagram ตามนโยบาย"],
 ["สถิติ","ข้อมูลจาก API แยกตามแพลตฟอร์ม"],["รายได้","ข้อมูลรายได้ที่ได้รับอนุญาต"],["ผู้ช่วยข้อความ","จัดร่างชื่อ แคปชั่น และแฮชแท็ก · แม่แบบในเครื่อง"],
 ["แจ้งเตือน","เหตุการณ์และงานที่ต้องดำเนินการ"],["บัญชีและความปลอดภัย","การยืนยันตัวตนและสิทธิ์การเข้าถึง"]
] as const;
function App(){
 const [active,setActive]=useState(()=>new URL(location.href).searchParams.has('youtube')?10:0);
 const [editing,setEditing]=useState<SavedPlan|null>(null);
 const [seed,setSeed]=useState<DraftSeed|null>(null);
 const [assistantSeed,setAssistantSeed]=useState<DraftSuggestions|null>(null);
 const [composeKey,setComposeKey]=useState(0);
 const [session,setSession]=useState<Session|null>(null);
 const [checking,setChecking]=useState(true);
 const [error,setError]=useState("");
 async function refresh(){
  setChecking(true);setError("");setSession(null);
  try{setSession(await api<Session>("/api/v1/me"));}
  catch(e){setError(e instanceof Error?e.message:"ไม่สามารถตรวจสอบสิทธิ์");}
  finally{setChecking(false);}
 }
 useEffect(()=>{void refresh();},[]);
 return <div className="layout"><aside className="sidebar"><header><span className="logo">SV</span><div><strong>SimVerse Studio</strong><small>ศูนย์บริหารคอนเทนต์</small></div></header>
 <nav aria-label="เมนูหลัก">{pages.map(([label],i)=><button key={label} type="button" aria-current={active===i?"page":undefined} onClick={()=>setActive(i)}>{label}</button>)}</nav><footer>v0.1.9-draft-assistant</footer></aside>
 <main><div className="top"><div><small>{session?session.workspace.name:"พื้นที่ทำงาน / ต้นแบบ"}</small><h1>{pages[active][0]}</h1><p>{pages[active][1]}</p></div><span className="status">{session?.mode==="demo"?"โหมดทดลอง":session?"ยืนยันสิทธิ์แล้ว":"ยังไม่ยืนยันสิทธิ์"}</span></div>
 <section className={"notice"+(session?.mode==="demo"?" demo-notice":"")} role="status"><strong>{checking?"กำลังตรวจสอบการเข้าสู่ระบบ":session?.mode==="demo"?"เว็บทดลอง — ไม่ได้เชื่อมบัญชีจริง":session?"พื้นที่ทำงานส่วนตัว · "+session.workspace.role:"ยังไม่ได้เข้าสู่ระบบหลังบ้าน"}</strong><p>{session?.mode==="demo"?"ลองเลือก MP4 สร้างแผน และตั้งเวลาได้ทันที · ข้อมูลแผนอยู่ในแท็บนี้เท่านั้น (รีโหลดได้ แต่ปิดแท็บแล้วหาย) · ไม่มีการส่งไฟล์หรือโพสต์จริง":session?"ไม่มีคลังวิดีโอถาวร · บันทึกแผนล่วงหน้าได้ · การเผยแพร่จริงยังปิดอยู่":checking?"รอตรวจสอบสถานะ":error}</p>{!checking&&!session&&<button className="action" onClick={()=>void refresh()}>ตรวจสอบอีกครั้ง</button>}</section>
 {session&&<div hidden={active!==1}><Compose key={composeKey} session={session} editing={editing} seed={seed} assistantSeed={assistantSeed} onSaved={()=>{setEditing(null);setSeed(null);setAssistantSeed(null);setComposeKey(n=>n+1);setActive(2);}} onCancel={()=>{setEditing(null);setSeed(null);setAssistantSeed(null);setComposeKey(n=>n+1);setActive(2);}}/></div>}
 {active===0&&session?.mode==="demo"&&<button className="action primary-action" onClick={()=>setActive(1)}>ทดลองสร้างโพสต์</button>}
 {active===1?(session?null:<section className="empty"><h2>กรุณาเข้าสู่ระบบก่อนเตรียมโพสต์</h2></section>):active===2&&session?<Calendar session={session} onEdit={plan=>{setEditing(plan);setSeed(null);setAssistantSeed(null);setComposeKey(n=>n+1);setActive(1);}} onReuse={plan=>{setEditing(null);setSeed(reusePlan(plan));setAssistantSeed(null);setComposeKey(n=>n+1);setActive(1);}}/>:active===8&&session?.compose.canPrepare?<section className="empty"><p>AI จริงยังไม่เชื่อมต่อ ตัวช่วยนี้จัดร่างจากรายละเอียดที่กรอกเองเท่านั้น</p><DraftAssistant standalone onApply={values=>{if(!window.confirm("เปิดร่างใหม่จากตัวช่วยข้อความ? ข้อมูลที่ยังไม่ได้บันทึกในหน้าสร้างโพสต์จะถูกแทนที่ แต่แผนที่บันทึกแล้วไม่เปลี่ยน"))return;setEditing(null);setSeed(null);setAssistantSeed(values);setComposeKey(n=>n+1);setActive(1);}}/></section>:active===0||active===10?<><h2>สถานะการเชื่อมต่อ</h2><div className="cards">{platforms.map(p=>p==="youtube"&&session&&session.mode!=="demo"?<YouTubeAccount key={p} session={session}/>:<article key={p} className="card"><div className="card-header"><h3>{platformInfo[p].label}</h3><span className="status">{session?.mode==="demo"?"ไม่เชื่อมในโหมดทดลอง":"ยังไม่เชื่อม"}</span></div><p>{platformInfo[p].detail}</p><div className="metric">— <small>ไม่มีข้อมูล</small></div></article>)}</div></>:<section className="empty"><h2>ยังไม่เปิดใช้งาน</h2><p>ฟังก์ชันนี้จะเปิดเมื่อมี Backend สิทธิ์ API และการทดสอบครบถ้วน</p></section>}
 </main></div>;
}
const root=document.getElementById("root");if(!root)throw new Error("Missing application root");createRoot(root).render(<React.StrictMode><App/></React.StrictMode>);
