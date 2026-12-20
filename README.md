# TWP nex — Get INVOLVED! ม.6 Online English Exercise & E-Certificate System

**ระบบแบบฝึกหัดภาษาอังกฤษออนไลน์และออกเกียรติบัตรอิเล็กทรอนิกส์ ระดับชั้นมัธยมศึกษาปีที่ 6 (ภาคเรียนที่ 2)**  
**บริษัท สำนักพิมพ์ ไทยวัฒนาพานิช จำกัด (TWP nex) | Entity: `ENT-TWP` | Version: `v2.4.0 (2026-12-20)`**

---

## จุดเด่นและมาตรฐานพร้อมใช้งานจริง (Master Standard v2.2.3)

1. **TWP nex Pastel Minimal UI + Dark Mode:** โลโก้ใหม่ **TWP nex**, Banner สีอ่อนสบายตา, `Sarabun` + `Source Code Pro`, A4 Print
2. **คลังข้อสอบ ม.6 ครบ 4 บทเรียน (53 ข้อ):** Pure English 100% + Tutor Insight ภาษาไทย, Part 2 Dropdown + Word Bank Chips, Early Exit Guard, Popup สรุปคะแนน + กล่องส่งคำถามถึงคุณครู
3. **Email Whitelist & เกียรติบัตร 2 ภาษาอัตโนมัติ:**
   - คัดกรองอีเมลจากชีต `Students_DB` (สลับระหว่าง `WHITELIST_ONLY` / `OPEN_REGISTER` ได้จากหน้าคุณครู)
   - เมื่อทำครบ 4/4 บท บันทึกทะเบียนลงชีต `Certificates` อัตโนมัติ พร้อมระบบ **ตรวจสอบรหัสเกียรติบัตร (Serial Verification)** และรองรับรูปลายเซ็นจริง (`CERT_SIG_URL`)
4. **แผงควบคุมคุณครู 3 แท็บ (Server-Side Passcode Only):**
   - **รายชื่อและผลคะแนน** (ยึด Best Score หรือ Latest Score ตามตั้งค่า + เพิ่มนักเรียนเข้า Whitelist + ส่งออก CSV UTF-8 BOM)
   - **กล่องข้อความคำถามจากนักเรียน** (กรอง รอตอบ/ตอบแล้ว + ส่งคำแนะนำกลับไปแสดงที่หน้านักเรียน)
   - **ตั้งค่านโยบายระบบ** (โหมด Email, Best/Latest Score, จำนวนครั้งทำซ้ำสูงสุด, เกณฑ์ผ่าน %, URL ลายเซ็น)
5. **ความปลอดภัยและ PDPA:** CSP, `escapeHtml()`, CORS-Safe `fetch()` + Timeout 30s + Offline Queue, Server-side PIN + Lockout + `resetAuthLockout()`, ป้าย PDPA + Modal + Consent Checkbox

---

## ขั้นตอนอัปเดต Google Apps Script (`v2.4.0`)

1. เปิด Google Sheets `TWP_GetInvolved_M6_Database` → **Extensions → Apps Script**
2. วางโค้ดทั้งหมดจาก [`google-apps-script.txt`](google-apps-script.txt) (รวม `Code.gs` + `TeacherCertService.gs` ไว้ในไฟล์เดียวพร้อมวาง) แทนที่โค้ดเดิม แล้วกด **Save**
3. รีเฟรช Google Sheets → เมนู **`🎓 TWP nex ม.6`** → กด **`🛡️ สำรองและอัปเกรดคอลัมน์ (Backup & Migrate)`** (สำรองไฟล์อัตโนมัติ + เติมคอลัมน์กล่องข้อความและค่าเริ่มต้น `Teacher_Config` โดยไม่ลบข้อมูลเดิม)
4. กลับไปที่ Apps Script → **Deploy → Manage deployments → Edit → Version: New version → Deploy**
5. ตรวจสอบ QA Gate: `node verify_standards.js` (`0 FAIL`)
