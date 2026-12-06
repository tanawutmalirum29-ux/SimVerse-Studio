# SimVerse Studio

หลังบ้านบริหารช่อง SimVerse สำหรับ YouTube, Facebook Page, Instagram และ TikTok — ภาษาไทยเป็นหลัก

> v0.1.9-draft-assistant: ระบบยืนยันตัวตน หน้าสร้างโพสต์ และ YouTube OAuth แบบอ่านข้อมูลระยะทดลอง ไม่ใช่ production. ยังไม่ provision Cloudflare, เชื่อมบัญชีจริง, อัปโหลดไปแพลตฟอร์ม หรือลบไฟล์จริง

## แนวทางใหม่: ไม่ทำคลังวิดีโอกลาง
1. เจ้าของดาวน์โหลด MP4 จาก SimVerse ลงเครื่องเอง
2. เลือกไฟล์ในหน้าสร้างโพสต์ เลือกช่องและเตรียมข้อความ
3. เมื่อเชื่อม API แล้ว จึงส่งไปยังช่องที่เลือก (ตั้งเวลาได้ตามความสามารถของแต่ละ API)
4. ถ้าต้องพักไฟล์เพื่อส่งหลายช่อง/รอเวลา ใช้พื้นที่ส่วนตัวชั่วคราวต่อหนึ่ง batch เท่านั้น
5. ลบไฟล์พักอัตโนมัติหลังทุกปลายทางที่เลือกยืนยันสำเร็จ หรือเจ้าของยืนยันเองสำหรับช่อง manual; ไม่ถือว่า accepted/processing/timeout คือสำเร็จ
6. เก็บเฉพาะประวัติงาน ข้อมูลโพสต์และสถิติที่นโยบายอนุญาต ไม่ลบไฟล์ต้นฉบับในอุปกรณ์หรือโพสต์บนแพลตฟอร์ม

ไม่มีคลังไฟล์ถาวร, ปุ่มส่งจากเกม, media variants, ระบบตัดต่อ/แปลงไฟล์ หรือ FFmpeg ในขอบเขตปัจจุบัน. งานค้าง/ล้มเหลวต้องเก็บไฟล์ชั่วคราวเพื่อแก้ไขและมีการเตือน; ไม่กำหนด TTL ลบงานค้างโดยพลการ.

## เริ่มต้น
Node.js 22+.
```sh
npm install
npm run dev
npm run check
```
Local Vite เป็น UI ไม่มีบัญชีจริง; Worker ต้องตั้งค่า Cloudflare Access และ D1 ก่อนใช้งาน. สำหรับ preview ไม่ต้องตั้งค่า R2. ดู [STAGING.md](docs/STAGING.md). ยังไม่มี lockfile ที่ตรวจสอบแล้ว; สร้างและ commit ก่อน production.

## สถานะและเอกสาร
- [PRODUCT](docs/PRODUCT.md) UX และขอบเขต
- [ARCHITECTURE](docs/ARCHITECTURE.md) โครงสร้างระบบและ lifecycle ไฟล์ชั่วคราว
- [PLATFORMS](docs/PLATFORMS.md) สิทธิ์/ข้อจำกัด API
- [ROADMAP](docs/ROADMAP.md) แผนพัฒนา
- [STAGING](docs/STAGING.md) ตั้งค่าเว็บขั้นต่ำ
- [DATA-MODEL](docs/DATA-MODEL.md), [API-CONTRACT](docs/API-CONTRACT.md), [API-PREVIEW](docs/API-PREVIEW.md)
- [SECURITY](docs/SECURITY.md), [OPERATIONS](docs/OPERATIONS.md)
- [CREATOR-INTEGRATION](docs/CREATOR-INTEGRATION.md) manual import เท่านั้น
- [CHANGELOG](CHANGELOG.md)

`src/dashboard/` หน้าสร้างโพสต์, `src/worker/` ยืนยันสิทธิ์และ helper ลบไฟล์เมื่อครบเงื่อนไข, `src/core/` กฎเผยแพร่, `migrations/` schema, `tests/` ชุดทดสอบ, `.github/workflows/` CI ไม่ deploy อัตโนมัติ

## กฎสำคัญ
- เว็บ private แม้ source เป็น public; ไม่เก็บ password/token ใน frontend/Git
- ไม่สร้าง library ใหม่ ไม่โหลดคลิปกลับจาก provider ไม่เก็บสำเนาถาวร
- ใช้ official API; TikTok manual โดยปริยายจนได้รับ Business API ตรง use case
- โพสต์จริงต้องมี approval, idempotency, reconcile และตรวจสถานะ provider
- ไม่ลบไฟล์พักก่อนทุกปลายทางที่เลือกสำเร็จ; cleanup ทำซ้ำได้และไม่แตะโพสต์หรือไฟล์ในเครื่อง
- ไม่มี fake metrics; แยกสถิติตามแพลตฟอร์มและนโยบาย

## YouTube
เริ่มจากสิทธิ์อ่านข้อมูลเท่านั้น ตรวจชื่อช่องจริงผ่าน API เมื่อเจ้าของอนุญาต ดู [YOUTUBE-SETUP.md](docs/YOUTUBE-SETUP.md) สำหรับการตั้งค่า Google และ Worker secrets. ไม่ต้องใช้ R2; ไม่เปิดเผยแพร่ และไม่มี token จริงใน Git.

## ปฏิทินและแผนเผยแพร่
เลือกหลายแพลตฟอร์ม ตั้งวันเดียวกันหรือแยกช่อง และบันทึกแผนลง D1 (ยังไม่อัปโหลดคลิปจริง). เปิดปฏิทินเพื่อแก้วันหรือลบแผน. ดู [SCHEDULING.md](docs/SCHEDULING.md) สำหรับโครงสร้าง native scheduling, durable cron/outbox/queue และ lifecycle ไฟล์พัก. ยังไม่มีการเผยแพร่ตามเวลาอัตโนมัติ.

## Cloudflare Workers Builds
If deploy logs report missing dist, set Settings > Build > Build command to `npm run build`, Deploy command to `npx wrangler deploy`, root directory to repository root. Repository Wrangler custom build also runs Vite before deploy. `npm run deploy` is an explicit build-then-deploy alternative; it may build twice. `npm run deploy:check` is a dry run. See [DEPLOYMENT.md](docs/DEPLOYMENT.md). A successful deploy alone does not configure Access, D1, routes or provider credentials.

## ระบบคิวเผยแพร่ระยะพัฒนา
เพิ่ม ledger และ runner ภายในสำหรับคิวที่ได้รับอนุมัติ, due time, lease, retry/reconcile และ cleanup หลังครบปลายทาง (ทดสอบ mock เท่านั้น). ดู [EXECUTION-QUEUE.md](docs/EXECUTION-QUEUE.md). ยังไม่มี activation, source upload, cron, queue หรือ provider write จริง; แผนปฏิทินไม่ใช่งานเผยแพร่จริง.

## ลิงก์ทดลอง (ไม่ใช่หลังบ้านจริง)
Root Wrangler config now deploys the isolated public demo Worker with workers.dev enabled. Expected URL after a successful Cloudflare deploy, based on the existing SimVerse account subdomain: https://simverse-studio.tanawutmalirum29.workers.dev/ (verify actual deployment/domain in dashboard). No credentials, D1, R2 or social API are used. Plans are metadata in per-tab sessionStorage, retained on reload but not durable across tab closure. MP4 remains local. Production/private staging uses the separate config and private Worker, never this demo. Browser tests run against local Wrangler, Chromium desktop/tablet/phone. See [DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Shorts / Reels / TikTok
เน้น MP4 ไม่เกิน 90 วินาที (แนะนำ 9:16); ตรวจความยาวและขนาดในเบราว์เซอร์ก่อนบันทึกแผน แยกชื่อ/แคปชั่น/แฮชแท็กและ YouTube keyword tags พร้อมตัวนับและตัวอย่างข้อความ. ดู [SHORT-CONTENT.md](docs/SHORT-CONTENT.md). ยังไม่ส่งไฟล์หรือเผยแพร่จริง; FFmpeg ใช้สร้างไฟล์ทดสอบใน CI เท่านั้น.

## ตัวช่วยข้อความและคลิปถัดไป
กรอกหัวข้อ เหตุการณ์จริง ซีรีส์ คำถาม และแฮชแท็ก เพื่อจัดร่างรายช่องแบบแม่แบบในเครื่อง ไม่ใช่ AI จริง; ดูข้อความพร้อมคัดลอกในปฏิทิน และใช้แผนเดิมเป็นต้นแบบคลิปใหม่โดยไม่คัดลอกไฟล์/ชื่อ/วันเวลาเดิม ดู [DRAFT-ASSISTANT.md](docs/DRAFT-ASSISTANT.md).
