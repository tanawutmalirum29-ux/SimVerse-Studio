# Product requirements — SimVerse Studio

## เป้าหมาย
ศูนย์บริหารคอนเทนต์เจ้าของช่อง ตั้งแต่คลิปต้นฉบับจาก Creator จนถึงติดตามผลการเผยแพร่ เป็นเว็บ private owner-first ไม่ใช่ SaaS สาธารณะหรือเครื่องมือดาวน์โหลดคลิปผู้อื่น ความสำเร็จ: ลดการอัปโหลดซ้ำ รู้สถานะทุกช่อง ตรวจความพร้อมก่อนโพสต์ ไม่พลาดงานที่ตั้งเวลา

## กลุ่มผู้ใช้
Owner: เชื่อม/ยกเลิกบัญชี อนุมัติการโพสต์ ลบ และจัดการทีม; Editor: จัดเตรียมไฟล์และร่างโพสต์ (การเผยแพร่จริงต้องผ่านสิทธิ์/approval); Viewer: อ่านข้อมูลที่ได้รับอนุญาตเท่านั้น. เริ่มด้วย owner เดียว แต่เก็บ workspace_id ตั้งแต่วันแรก

## หน้าจอและ flow
| เมนู | รายละเอียด | Acceptance |
|---|---|---|
| ภาพรวม | สถานะ 4 ช่อง งานครบกำหนด งานค้าง ข้อผิดพลาด; KPI แยกช่อง | ไม่มีสถิติปลอม; แสดง stale/unavailable |
| คลังคลิป | drag/drop, resumable, thumbnail, preview, metadata, search, tags, folders, dedup, trash | ไฟล์ต้นฉบับ immutable; resume หลัง reload; dedup เฉพาะ workspace |
| ตัดต่อ | trim/crop, 16:9 / 9:16 / 1:1, keyframe จุดสนใจ, safe zone, caption, cover | แสดง preview ตรงไฟล์ output; ไม่แก้ต้นฉบับ; export ได้เมื่อไม่มี social grant |
| สร้างโพสต์ | เลือกต้นฉบับ/variant, เลือกบัญชี, title/caption/hashtag/cover, disclosure, privacy, validation | สรุปปลายทางและ consent ก่อนส่ง; แยกผลแต่ละช่อง |
| ปฏิทิน | วัน/สัปดาห์/เดือน, timezone, drag-reschedule, filter, retry/reconcile | เก็บ UTC แสดง Asia/Bangkok; ห้ามเลื่อนรายการที่เริ่ม upload แบบเงียบ |
| ประวัติโพสต์ | สถานะ per target, remote ID, permalink, timeline, audit | สำเร็จเมื่อ provider ยืนยัน; timeout แสดงไม่แน่นอน |
| คอมเมนต์ | unread, filter, thread, reply/hide/moderate ตาม grant | แสดงที่มาชัด, ไม่ auto-spam; preview ก่อนตอบ |
| ข้อความ | Meta conversations ที่ได้รับสิทธิ์, inbox และ reply window | ตรวจ policy ตอนส่ง; ไม่ส่งข้อความหาผู้ติดตามโดยพลการ |
| สถิติ | views, reach, watch time, retention, followers, engagement ตาม provider | tooltip นิยาม/ช่วงเวลา/timezone; unavailable ไม่ใช่ 0 |
| รายได้ | รายได้ประมาณการเมื่ออนุญาต, currency/source/date | ไม่สร้างตัวเลขจากการคาดเดา; แยก estimated/actual |
| AI | ร่าง caption, title, hashtag, story hook, subtitles, suggestions | เจ้าของแก้ไขและอนุมัติ; no automatic publishing/replies |
| แจ้งเตือน | publish result, permission expiry, quota, review required | dedup, action links, ไม่มี secret |
| ตั้งค่า | owner security, OAuth connection, scope health, audit, export/delete | revoke ได้; ทุกการกระทำ sensitive ต้องยืนยัน |

## UX
- Thai-first, รองรับข้อความยาว, keyboard, touch target >=44px, screen reader, dark/light และ contrast ตาม WCAG AA
- Desktop sidebar / iPad landscape / mobile compact navigation; รองรับทุก orientation โดยไม่บังคับเกมเปลี่ยน orientation
- แยก offline/empty/loading/error/blocked/permission-expired/stale ชัดเจน; มีปุ่ม retry เมื่อปลอดภัยเท่านั้น
- ทุกหน้าต้องระบุบัญชี/แพลตฟอร์มและ timezone; คงฟอร์ม draft เมื่อ reload
- ไม่โชว์ปุ่ม disabled โดยไร้คำอธิบาย; manual fallback เตรียมไฟล์และ metadata และให้ผู้ใช้ลงเองที่แอปทางการ
- ไม่มีการเชื่อมบัญชีจริงในต้นแบบ foundation

## Non-goals
ไม่สร้าง social platform ใหม่ ไม่ดาวน์โหลดหรือย้ายคลิปที่ดึงจาก TikTok ไปแพลตฟอร์มอื่น ไม่หลบ App Review ไม่จำลองสถิติ ไม่เก็บ social passwords ไม่ทำ automated engagement.
