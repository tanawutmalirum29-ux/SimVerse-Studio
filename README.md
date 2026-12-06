# SimVerse Studio

ศูนย์บริหารคอนเทนต์ SimVerse สำหรับ YouTube, Facebook Page, Instagram และ TikTok — ภาษาไทยเป็นหลัก

> สถานะ: v0.1.1-private-preview (โค้ดระบบส่วนตัวและคลัง MP4 ระยะทดลอง) ยังไม่เชื่อมบัญชีจริง ไม่เก็บ Token จริง ไม่เผยแพร่โพสต์ ไม่เปิดบริการ production และไม่แสดงสถิติจำลองเป็นสถิติจริง

## เริ่มต้น
ต้องใช้ Node.js 22+ และ npm

```sh
npm install
npm run dev
npm run check
```

- `npm run dev` เปิดหน้าต้นแบบบน Vite
- `npm run typecheck` ตรวจ TypeScript
- `npm test` ทดสอบสถานะงานและการปิดสิทธิ์โดยปริยาย
- `npm run build` สร้างไฟล์ frontend
- `npm run check` ตรวจทั้งสามอย่าง
- `npx wrangler dev` เปิด Worker แบบปิดโดยปริยาย; ใช้ docs/STAGING.md สำหรับ staging
- ยังไม่มี lockfile ในชุดเริ่มต้น: สร้างและ commit package-lock.json หลังติดตั้งและตรวจ dependency จริง แล้วเปลี่ยน CI เป็น npm ci ก่อน production

## เอกสารหลัก
| เอกสาร | เนื้อหา |
|---|---|
| [PRODUCT](docs/PRODUCT.md) | ขอบเขตผลิตภัณฑ์และ UX ทุกหน้าจอ |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | โครงสร้าง Worker, storage, queue, connector |
| [PLATFORMS](docs/PLATFORMS.md) | API, สิทธิ์, เงื่อนไขและ fallback ของทั้ง 4 แพลตฟอร์ม |
| [ROADMAP](docs/ROADMAP.md) | งานตาม milestone, dependency และเกณฑ์รับงาน |
| [SECURITY](docs/SECURITY.md) | Auth, Token, ข้อมูลผู้ชม, App Review |
| [DATA-MODEL](docs/DATA-MODEL.md) | Entity, migration และ idempotency |
| [API-CONTRACT](docs/API-CONTRACT.md) | สัญญา API ที่เสนอและ error codes |
| [CREATOR-INTEGRATION](docs/CREATOR-INTEGRATION.md) | เชื่อมคลิปจาก SimVerse โดยไม่กระทบเกม |
| [OPERATIONS](docs/OPERATIONS.md) | Deploy, monitoring, recovery, test matrix, ต้นทุน |
| [STAGING](docs/STAGING.md) | ตั้งค่า Access, D1/R2 และตรวจรับ private preview |
| [CHANGELOG](CHANGELOG.md) | ประวัติเวอร์ชัน |

## โครงสร้าง
```
src/dashboard/             React + TypeScript UI ภาษาไทย (ต้นแบบ)
src/core/                  กฎความสามารถและ state machine
src/platforms/             สัญญา adapter (ยังไม่มี API จริง)
src/worker/                Worker Access JWT + DB membership + private media preview; ปิด API อื่น
migrations/                SQL migrations 0001–0002; ยังไม่ apply production
tests/                     unit tests
docs/                      สถาปัตยกรรม ข้อกำหนด และ roadmap
.github/workflows/         CI; ไม่ deploy อัตโนมัติ
```

## หลักการที่ห้ามละเมิด
1. ใช้ API ทางการเท่านั้น ไม่เก็บรหัสผ่านโซเชียล ไม่ใช้ scraping หรือ browser bot หลบข้อกำหนด
2. การเชื่อมบัญชีและอนุมัติแอปเป็นคนละเรื่อง; UI ต้องสะท้อนสิทธิ์จริง
3. โพสต์หนึ่งรายการต่อหนึ่งบัญชีต่อหนึ่งคำสั่งที่ผู้ใช้อนุมัติ; ไม่ retry แบบสุ่มหลัง timeout
4. วิดีโอต้นฉบับไม่ถูกทำลาย และไม่บังคับเกมเปลี่ยน orientation
5. เว็บหลังบ้านเป็น private แม้ source code เป็น public; ห้ามนำข้อมูลบัญชี/secret ลง Git
6. แยกสถิติรายแพลตฟอร์มและระบุวันที่อัปเดต ไม่สร้างยอดรวมที่ขัดนโยบาย
7. Feature ที่ยังไม่รองรับแสดงเหตุผล ไม่แสดงปุ่มที่หลอกว่าใช้งานได้

ชื่อผลิตภัณฑ์: SimVerse Studio. ตัวผลิตวิดีโอ SimVerse เดิมยังทำงานเป็นระบบแยกกัน

## Private preview
ดู [STAGING.md](docs/STAGING.md) ก่อน provision จริง. Worker ตรวจ JWT และสิทธิ์สมาชิก; คลังกำหนด 16 MiB/MP4 สำหรับทดลองเท่านั้น ต้องเปิด feature flag และตั้งค่า Access, D1, R2 ก่อนใช้งาน ไม่ใช่ release production. Local Vite ไม่มี backend/auth จริงและไม่แสดงข้อมูลส่วนตัว
