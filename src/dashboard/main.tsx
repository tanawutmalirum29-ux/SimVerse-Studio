import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { platforms, platformInfo } from "../core/platforms.ts";
import "./styles.css";

const pages = [
  ["ภาพรวม", "ตรวจสอบสถานะช่องและงานทั้งหมด"],
  ["คลังวิดีโอ", "นำเข้าไฟล์จาก SimVerse หรืออุปกรณ์ ต้นฉบับและเวอร์ชันย่อย"],
  ["สร้างโพสต์", "จัดเตรียมรายละเอียดรายแพลตฟอร์ม ตรวจสิทธิ์ก่อนส่ง"],
  ["ปฏิทิน", "กำหนดเวลาเผยแพร่และติดตามคิว"],
  ["คอมเมนต์", "จัดการความคิดเห็นเฉพาะสิทธิ์ที่ได้รับ"],
  ["ข้อความ", "ข้อความ Facebook และ Instagram ตามนโยบาย"],
  ["สถิติ", "ข้อมูลจาก API แยกตามแพลตฟอร์ม"],
  ["รายได้", "ข้อมูลรายได้ที่ได้รับอนุญาตและวันที่อัปเดต"],
  ["ผู้ช่วย AI", "ร่างเนื้อหาและสร้างเวอร์ชันวิดีโอโดยผู้ใช้อนุมัติ"],
  ["แจ้งเตือน", "เหตุการณ์และงานที่ต้องดำเนินการ"],
  ["บัญชีและความปลอดภัย", "เชื่อม OAuth และจัดการสิทธิ์การเข้าถึง"]
] as const;

function App() {
  const [active, setActive] = useState(0);
  return <div className="layout">
    <aside className="sidebar">
      <header><span className="logo">SV</span><div><strong>SimVerse Studio</strong><small>ศูนย์บริหารคอนเทนต์</small></div></header>
      <nav aria-label="เมนูหลัก">{pages.map(([label], i) =>
        <button key={label} type="button" aria-current={active === i ? "page" : undefined} onClick={() => setActive(i)}>{label}</button>
      )}</nav>
      <footer>v0.1.0-foundation</footer>
    </aside>
    <main>
      <div className="top"><div><small>พื้นที่ทำงาน / ต้นแบบ</small><h1>{pages[active][0]}</h1><p>{pages[active][1]}</p></div><span className="status">ยังไม่เปิดใช้จริง</span></div>
      <section className="notice" role="status"><strong>กำลังวางระบบพื้นฐาน</strong><p>ยังไม่มีบัญชีเชื่อมต่อหรือข้อมูลจริง ไม่มีการส่งโพสต์ไปยังแพลตฟอร์ม</p></section>
      {active === 0 || active === 10 ? <>
        <h2>สถานะการเชื่อมต่อ</h2><div className="cards">{platforms.map(p =>
          <article key={p} className="card"><div className="card-header"><h3>{platformInfo[p].label}</h3><span className="status">ยังไม่เชื่อม</span></div><p>{platformInfo[p].detail}</p><div className="metric">— <small>ไม่มีข้อมูล</small></div></article>
        )}</div>
      </> : <section className="empty"><h2>ยังไม่มีข้อมูล</h2><p>เมนูนี้เป็นโครงร่าง UX; ฟังก์ชันจะเปิดใช้เมื่อมีระบบฝั่งเซิร์ฟเวอร์ สิทธิ์ API และการทดสอบครบถ้วน</p></section>}
    </main>
  </div>;
}
const root = document.getElementById("root");
if (!root) throw new Error("Missing application root");
createRoot(root).render(<React.StrictMode><App /></React.StrictMode>);
