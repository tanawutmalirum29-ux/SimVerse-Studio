import React,{useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {platforms,platformInfo} from "../core/platforms.ts";
import {api,type Session} from "./api.ts";
import Library from "./Library.tsx";
import "./styles.css";
const pages=[
 ["ภาพรวม","ตรวจสอบสถานะช่องและงานทั้งหมด"],["คลังวิดีโอ","นำเข้าไฟล์ต้นฉบับจากอุปกรณ์"],["สร้างโพสต์","จัดเตรียมรายละเอียดรายแพลตฟอร์ม"],
 ["ปฏิทิน","กำหนดเวลาเผยแพร่และติดตามคิว"],["คอมเมนต์","จัดการความคิดเห็นเฉพาะสิทธิ์ที่ได้รับ"],["ข้อความ","ข้อความ Facebook และ Instagram ตามนโยบาย"],
 ["สถิติ","ข้อมูลจาก API แยกตามแพลตฟอร์ม"],["รายได้","ข้อมูลรายได้ที่ได้รับอนุญาต"],["ผู้ช่วย AI","ร่างเนื้อหาและสร้างเวอร์ชันวิดีโอ"],
 ["แจ้งเตือน","เหตุการณ์และงานที่ต้องดำเนินการ"],["บัญชีและความปลอดภัย","การยืนยันตัวตนและสิทธิ์การเข้าถึง"]
] as const;
function App(){
 const [active,setActive]=useState(0);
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
 <nav aria-label="เมนูหลัก">{pages.map(([label],i)=><button key={label} type="button" aria-current={active===i?"page":undefined} onClick={()=>setActive(i)}>{label}</button>)}</nav><footer>v0.1.1-private-preview</footer></aside>
 <main><div className="top"><div><small>{session?session.workspace.name:"พื้นที่ทำงาน / ต้นแบบ"}</small><h1>{pages[active][0]}</h1><p>{pages[active][1]}</p></div><span className="status">{session?"ยืนยันสิทธิ์แล้ว":"ยังไม่ยืนยันสิทธิ์"}</span></div>
 <section className="notice" role="status"><strong>{checking?"กำลังตรวจสอบการเข้าสู่ระบบ":session?"พื้นที่ทำงานส่วนตัว · "+session.workspace.role:"ยังไม่ได้เข้าสู่ระบบหลังบ้าน"}</strong><p>{session?"การเชื่อมบัญชีโซเชียลและเผยแพร่ยังปิดอยู่":checking?"รอตรวจสอบสถานะ":error}</p>{!checking&&!session&&<button className="action" onClick={()=>void refresh()}>ตรวจสอบอีกครั้ง</button>}</section>
 {active===1&&session?.media.available?<Library session={session}/>:active===0||active===10?<><h2>สถานะการเชื่อมต่อ</h2><div className="cards">{platforms.map(p=><article key={p} className="card"><div className="card-header"><h3>{platformInfo[p].label}</h3><span className="status">ยังไม่เชื่อม</span></div><p>{platformInfo[p].detail}</p><div className="metric">— <small>ไม่มีข้อมูล</small></div></article>)}</div></>:<section className="empty"><h2>{active===1?"คลังยังไม่พร้อม":"ยังไม่เปิดใช้งาน"}</h2><p>{active===1?"ต้องตั้งค่า Access, D1 และ R2 ก่อนใช้งานคลังส่วนตัว":"ฟังก์ชันนี้จะเปิดเมื่อมี Backend สิทธิ์ API และการทดสอบครบถ้วน"}</p></section>}
 </main></div>;
}
const root=document.getElementById("root");if(!root)throw new Error("Missing application root");createRoot(root).render(<React.StrictMode><App/></React.StrictMode>);
