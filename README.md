# TWP nex — Get INVOLVED! ม.6 Online English Exercise & E-Certificate System

**ระบบแบบฝึกหัดภาษาอังกฤษออนไลน์และออกเกียรติบัตรอิเล็กทรอนิกส์ ระดับชั้นมัธยมศึกษาปีที่ 6 (ภาคเรียนที่ 2)**  
**บริษัท สำนักพิมพ์ ไทยวัฒนาพานิช จำกัด (TWP nex) | Entity: `ENT-TWP` | Version: `v2.3.0 (2026-12-20)`**

---

## จุดเด่นและมาตรฐานความปลอดภัย (Master Standard v2.2.3)

1. **TWP nex Pastel Minimal UI + Dark Mode:**
   - โลโก้ใหม่ **TWP nex** (`assets/twp-nex-logo.png`), Banner โทนสีอ่อนสะอาดตา, ฟอนต์ `Sarabun` + `Source Code Pro`, รองรับ Dark Mode และ A4 Print
2. **คลังข้อสอบ ม.6 ครบ 4 บทเรียน (53 ข้อ):**
   - ตัวเลือกและคำถามภาษาอังกฤษแท้ 100% + คำอธิบายเจาะลึกจากติวเตอร์ภาษาไทยหลังตรวจ
   - **Part 2 ทุกบทเรียน** เป็น Dropdown เลือกคำตอบพร้อม **Word Bank Chips** แตะเติมคำอัตโนมัติ
   - มี **Early Exit Guard** ไม่เปิดเฉลยข้อที่เว้นไว้ และ **Popup สรุปคะแนน** พร้อมกล่องข้อความขอคำแนะนำถึงคุณครู
3. **การยืนยันตัวตนด้วย Email & เกียรติบัตร 2 ภาษา:**
   - ตรวจสอบ Email จาก Google Sheets `TWP_GetInvolved_M6_Database` พร้อมบันทึกชื่อ–นามสกุลจริงทั้งภาษาไทยและภาษาอังกฤษ
   - เกียรติบัตร High-DPI `1200×850` px แสดงโลโก้ **TWP nex**, จัดกลุ่มสระไทยด้วย `/\P{M}\p{M}*/gu` (Zero Floating Vowels), วันที่และ Serial แบบ Dynamic
4. **ความปลอดภัยและ PDPA (`[PASSCODE-SERVER-ONLY]`, `[PDPA-UI-MINIMIZE]`, `[GAS-ZERO-DESTRUCT]`):**
   - รหัสผ่านคุณครูตรวจฝั่ง Google Apps Script (`PropertiesService`) เท่านั้น ไม่มีรหัสผ่านหรือ Backdoor ฝังในโค้ดฝั่ง Client พร้อมระบบ Brute-Force Lockout (5 ครั้ง / 5 นาที) และ `resetAuthLockout()`
   - มีป้าย + Modal นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA), Checkbox ยินยอม, และแบนเนอร์เตือนไม่เก็บเลขบัตรประชาชนหรือเลขบัญชีธนาคาร
   - CORS-safe `fetch()` (`text/plain;charset=utf-8`), Timeout 30 วินาที, `requestId` กันแถวซ้ำ, และ **Offline Queue** ซิงค์อัตโนมัติเมื่อกลับมาออนไลน์

---

## โครงสร้างไฟล์ (Modular Architecture)

```text
สรุปคลิป แบบฝึกหัด M.6/
├── assets/
│   ├── twp-nex-logo.png          # โลโก้ TWP nex ทางการ
│   ├── xlsx.full.min.js          # SheetJS (Local)
│   └── js/
│       ├── config.js             # SSOT Constants, Version, escapeHtml, Semver
│       ├── api.js                # CORS-Safe GAS Gateway + Offline Queue
│       ├── exercise.js           # Exercise Engine, Dropdowns & Summary Modal
│       ├── certificate.js        # High-DPI Bilingual E-Certificate Canvas
│       └── app.js                # Routing, Auth, Teacher Portal & PDPA Modal
├── index.html                    # Semantic HTML5 Shell + CSP + Pastel Minimal UI
├── m6_units_data.js              # คลังข้อสอบ ม.6 ทั้ง 4 Units (53 ข้อ)
├── Code.gs                       # Google Apps Script Backend v2.3.0 (Zero-Destruction)
├── google-apps-script.txt        # สำเนา Code.gs สำหรับคัดลอกลง Apps Script
├── version.json                  # Release Version & ISO Date SSOT
├── verify_standards.js           # Automated Standards QA Gate (node verify_standards.js)
└── PROJECT_STATUS.md             # Handover Log & 2-Minute Rollback Playbook
```

---

## ขั้นตอนการอัปเดตและ Deploy Google Apps Script (`TWP_GetInvolved_M6_Database`)

1. เปิด Google Sheets **`TWP_GetInvolved_M6_Database`** → เมนู **ส่วนขยาย (Extensions)** → **Apps Script**
2. คัดลอกโค้ดทั้งหมดจาก [`Code.gs`](Code.gs) ไปวางแทนที่โค้ดเดิมและกดบันทึก
3. กลับมาที่ Google Sheets (รีเฟรช 1 ครั้ง) จะเห็นเมนู **`🎓 TWP nex ม.6`**:
   - กด **`🔐 ตั้งค่ารหัสผ่านคุณครู (Set Teacher PIN)`** เพื่อตั้งรหัสผ่านลง `ScriptProperties`
   - กด **`🛡️ สำรองและอัปเกรดคอลัมน์ (Backup & Migrate)`** เพื่อให้ระบบสำรองไฟล์ลง Drive อัตโนมัติและเพิ่มคอลัมน์ใหม่ทางขวาโดยไม่ลบข้อมูลเก่า
4. กลับไปที่ Apps Script → กด **Deploy** → **Manage deployments** → กดรูปดินสอ (Edit) → เลือก **Version: New version** → ตั้งค่า `Execute as: Me`, `Who has access: Anyone` → กด **Deploy**

---

## การตรวจสอบคุณภาพก่อน Deploy (QA Gate)

```powershell
node verify_standards.js
```

ต้องผ่าน **`0 FAIL`** ทุกข้อก่อน Push ขึ้น GitHub (`https://github.com/Doit-on/Exercise_Get-M6.git`) ครับ
