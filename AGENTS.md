# กติกาสำหรับผู้พัฒนาและ coding agents

อ่าน README และ docs/ROADMAP.md ก่อนแก้ไขงาน จากนั้นอ่านเอกสารเฉพาะส่วน

- ภาษาไทยเป็นค่าเริ่มต้นของ UI; error ต้องอธิบายการแก้ไขได้ ไม่เผย token/รายละเอียดภายใน
- ก่อนเปลี่ยน behavior ให้เพิ่ม test หรือ acceptance criterion; รัน typecheck/test/build ก่อน PR
- ห้ามแก้ schema ที่ apply ไปแล้ว; เพิ่ม migration ใหม่และวาง rollback/backup
- ทุก operation ที่เปลี่ยนสถานะต้องตรวจสิทธิ์ workspace ฝั่ง server; ห้ามเชื่อ capability จาก client
- งานส่งโพสต์ต้องมี immutable snapshot, idempotency key, audit log และ reconcile กรณีผลไม่แน่นอน
- ห้ามเรียก real social API จาก CI; ใช้ fixtures/mocks และ explicit opt-in สำหรับ sandbox
- ห้ามเปิด production, auto-publish, auto-reply, หรือ delete real content จนผ่าน release gate และได้รับการอนุมัติ
- TikTok Direct Post ปิดสำหรับ internal-only tool; Business Accounts API เปิดได้เมื่อมีหลักฐาน approval ที่ตรง use case
- ห้ามนำ token, app secret, account ID จริง, คลิปจริง, ข้อมูลผู้ชม หรือไฟล์ .env ขึ้น Git
- ห้ามใช้ fake metrics หรือรายงานว่าเผยแพร่สำเร็จหาก upstream ไม่ยืนยัน
- ปรับ docs/PLATFORMS.md ทุกครั้งที่พบการเปลี่ยนนโยบาย/API
- แยกการทดลองและงาน production; อย่าเปลี่ยน SimVerse เดิมโดยปริยาย
