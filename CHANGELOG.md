# Changelog

## 0.1.9-draft-assistant
- ตัวช่วยจัดร่างตามหัวข้อและเหตุการณ์จริงที่เจ้าของกรอก แยกแพลตฟอร์ม, เติมเฉพาะช่องว่างโดยปริยาย, ไม่มี external AI
- ปฏิทินแสดงข้อความพร้อมคัดลอก และใช้แผนเป็นต้นแบบคลิปใหม่โดยไม่คัดลอก source/วันเวลา/identity
- ทดสอบ pure helper และ Chrome E2E เพิ่ม; no real publish or storage changes

## 0.1.8-short-content
- เน้น Shorts/Reels/TikTok ไม่เกิน 90 วินาที, 9:16 เป็นคำแนะนำ, browser metadata inspection และคำเตือน Shorts >60s ลิขสิทธิ์
- แยก field/limit ชื่อ, แคปชั่น, แฮชแท็ก, YouTube keyword tags; ตัวอย่างข้อความและคัดลอก, แชร์ข้อความข้ามช่องแบบแก้แยกได้
- รองรับ optional metadata ใน plan JSON เดิม; validation ใช้ร่วม browser/demo/private API; core และ Chromium tests ด้วยไฟล์ MP4 สังเคราะห์
- ยังไม่มี upload/publish จริง, ไม่มี FFmpeg runtime หรือคลังวิดีโอถาวร

## 0.1.7-browser-preview
- เปิด workers.dev เฉพาะ Worker ทดลอง UI แยกจาก private backend; เลือก MP4 และจัดปฏิทินได้โดยไม่ต้องตั้ง D1/Access; sessionStorage ต่อแท็บ ไม่ส่งไฟล์หรือโพสต์
- เพิ่ม Chromium browser E2E บน desktop/tablet/phone ผ่าน local Wrangler, screenshot artifacts และ server isolation tests
- แก้ SQLite null-prototype row normalization ใน due scan ของ v0.1.6
- ยังต้องยืนยัน URL จาก Cloudflare Deploy จริง; ยังไม่เชื่อมบัญชีหรือเผยแพร่จริง

## 0.1.6-queue-foundation
- Durable execution ledger migration 0005; account-bound immutable approval/schedule/source metadata, due scans and fenced leases
- Internal mocked adapter runner: confirmed-not-sent retry, expired/unknown reconcile, late review, atomic per-target confirmation and cleanup retry
- No live activation, upload, Cron/Queue binding, write credentials or publishing; current calendar still draft only

## 0.1.5-deploy-fix
- แก้ Cloudflare Workers Builds ที่เรียก Wrangler ก่อนสร้าง dist: custom build, explicit deploy script, CI clean-directory dry-run, deployment guide
- Pin Wrangler 4.171.0 (version reported available in deployment log); no secrets, routes, bindings or production publish changes

## 0.1.4-schedule-preview
- เพิ่มปฏิทินแผนหลายคลิปแบบ durable metadata, เลือก 1–4 แพลตฟอร์มและตั้งเวลาไทยร่วมกัน/แยกกัน พร้อมประเภทโพสต์ ชื่อและคำบรรยายรายช่อง
- Migration 0004, revisioned CRUD, tenant/role guard, idempotent create, UTC conversion and pure dispatch strategy tests
- ตรวจแนวทาง native scheduling ของ YouTube/Facebook, server due-time Instagram/TikTok approved Business และ Cloudflare queue delay limit; เอกสาร SCHEDULING.md
- ยังไม่ใช่คิวเผยแพร่จริง: ไม่มีไฟล์อัปโหลด, activation, Cron/Queue executor, offline grants หรือการโพสต์จริง; ไม่สร้างคลังถาวร

## 0.1.3-youtube-preview
- เพิ่ม YouTube OAuth แบบอ่านข้อมูลช่อง: owner-only consent, state/PKCE, AES-GCM, verified channel, local unlink และ best-effort revoke
- เพิ่ม migration 0003, UI ภาษาไทย, mocked provider/JWT/SQLite tests และคู่มือตั้งค่า
- ยังไม่เชื่อมบัญชีจริงหรือ deploy; ไม่มี refresh token, upload, scheduling หรือคลังวิดีโอ; release gates ยังไม่ครบ

## 0.1.2-posting-preview
- เปลี่ยนขอบเขตตามเจ้าของ: ไม่ทำคลังคลิปกลาง ไม่เชื่อมส่งจาก Creator ไม่ทำระบบตัดต่อ; เลือก MP4 เองและพรีวิวในเครื่อง
- ถอด API คลังไฟล์และ R2 binding ที่เคยวางใน PR; ตั้งค่า preview ด้วย Access + D1 เท่านั้น
- เพิ่ม transient batch schema และ cleanup helper พร้อม test สำหรับลบไฟล์หลังทุกปลายทางที่เลือกยืนยันสำเร็จ; เก็บประวัติไว้และ retry ได้
- ยังไม่ส่งไฟล์ขึ้นเซิร์ฟเวอร์/โซเชียลจริง ไม่มี scheduler/cleanup live; ต้องเชื่อม provider, temporary upload และ recovery ก่อนเปิดใช้งาน

## 0.1.1-private-preview (แนวทางเดิมที่ถูกแทนที่ใน PR ก่อน merge)
- Cloudflare Access JWT verification (jose), exact origin และ workspace membership; Worker ปิด static/API เมื่อยังตั้งค่าไม่ครบ
- D1 migration 0002; private R2 MP4 import ขนาดทดลอง 16 MiB, server SHA-256 dedup, list/download และ UI ภาษาไทย
- เพิ่ม JWT, SQLite migration/isolation, media/dedup และ fail-closed tests; staging configuration example และขั้นตอนตรวจรับ
- ยังไม่ provision/deploy, ไม่เปิด OAuth/เผยแพร่, ไม่มี multipart/resume/total quota/GC/codec validation; ต้องผ่าน staging และ release gate ก่อน production

## 0.1.0-foundation
- ข้อกำหนด UX, architecture, API capabilities, security, deployment และ roadmap
- React/Vite dashboard ต้นแบบภาษาไทย แสดงสถานะไม่เชื่อมต่อและรายการเมนู
- Core state machine, capability gate และ adapter contract ที่ยังไม่เรียก API จริง
- Worker health endpoint และ deny-by-default API
- SQL migration ฉบับตั้งต้น, unit tests และ CI configuration

ยังไม่ถือเป็น v0.1 production: OAuth, auth ฝั่ง server, binding, persistent CRUD, live platform integration และ deployment ยังไม่เสร็จ
