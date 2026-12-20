/**
 * Google Apps Script — TWP nex Get INVOLVED! M.6 Backend (Master Standard v2.2.3)
 * Entity: ENT-TWP | Database: TWP_GetInvolved_M6_Database | Version: v2.3.0 (2026-12-20)
 * Controls: Zero-Destruction, Additive migrateSchema + Drive Backup, Server Passcode Auth
 * (PropertiesService + CacheService lockout + resetAuthLockout), Fast LockService + Batch I/O,
 * requestId Idempotency, Asia/Bangkok ISO, Uniform { ok, status, code, message, data, meta }
 */

const APP_VERSION = "v2.3.0";
const RELEASE_DATE = "2026-12-20";
const ENTITY_ID = "ENT-TWP";
const TIMEZONE = "Asia/Bangkok";
const VALID_UNITS = ["unit5", "unit6", "unit7", "unit8"];

const TABS = {
  STUDENTS: "Students_DB", NAME_BASE: "Name_base", LOGIN_LOGS: "Login_Logs",
  SCORES: "Scores_Log", CERTS: "Certificates", CONFIG: "Teacher_Config"
};

const SCHEMA = {
  Students_DB: ["Student ID", "ชื่อ-นามสกุล (ไทย)", "Full Name (English)", "โรงเรียน", "ระดับชั้น", "ห้อง", "อีเมล (Email)", "สถานะ (Status)", "วันที่ลงทะเบียน", "Entity_ID", "is_deleted", "deleted_at", "deleted_by", "created_at", "updated_at"],
  Name_base: ["Student ID", "ชื่อ-นามสกุล (ไทย)", "Full Name (English)", "โรงเรียน", "ระดับชั้น", "อีเมลอ้างอิง"],
  Login_Logs: ["Timestamp", "อีเมล", "ชื่อ-นามสกุล (ไทย)", "Full Name (English)", "โรงเรียน", "สถานะการล็อกอิน", "User Agent / Device", "Entity_ID"],
  Scores_Log: ["Timestamp", "Student ID", "อีเมล", "ชื่อ-นามสกุล (ไทย)", "Full Name (English)", "โรงเรียน", "ห้อง", "Unit", "คะแนนที่ได้ (Score)", "คะแนนเต็ม (Total)", "ร้อยละ (%)", "สถานะผ่าน", "รายละเอียดคำตอบ (JSON)", "ข้อความถึงคุณครู (Student Note)", "request_id", "Entity_ID", "is_deleted", "deleted_at", "deleted_by", "created_at", "updated_at"],
  Certificates: ["Certificate ID", "Student ID", "ชื่อ-นามสกุล (ไทย)", "Full Name (English)", "โรงเรียน", "ระดับชั้น", "อีเมล", "วันที่อนุมัติ", "สถานะการปลดล็อก", "คะแนนเฉลี่ยสะสม", "Serial Hash", "Entity_ID", "is_deleted", "created_at", "updated_at"],
  Teacher_Config: ["Key", "Value", "คำอธิบาย", "updated_at"]
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("🎓 TWP nex ม.6")
    .addItem("⚡ สร้างชีตที่ขาด (Additive Setup - ไม่ลบข้อมูลเดิม)", "setupAllSheets")
    .addItem("🧪 ทดสอบแผนอัปเกรดคอลัมน์ (Migrate Dry-Run)", "runMigrateSchemaDryRun")
    .addItem("🛡️ สำรองและอัปเกรดคอลัมน์ (Backup & Migrate)", "runMigrateSchemaApply")
    .addSeparator()
    .addItem("🔐 ตั้งค่ารหัสผ่านคุณครู (Set Teacher PIN)", "promptSetTeacherPin")
    .addItem("🔓 ปลดล็อกการเข้าสู่ระบบคุณครู (Reset Lockout)", "resetAuthLockout")
    .addToUi();
}

function promptSetTeacherPin() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt("ตั้งค่ารหัสผ่านคุณครู (Script Properties)", "กรอกรหัส PIN อย่างน้อย 4 ตัวอักษร:", ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const pin = String(res.getResponseText() || "").trim();
  if (pin.length < 4) { ui.alert("รหัส PIN ต้องมีอย่างน้อย 4 ตัวอักษรครับ"); return; }
  setTeacherPin(pin);
  ui.alert("บันทึกรหัสผ่านคุณครูลง Script Properties เรียบร้อยแล้ว");
}

function setTeacherPin(newPin) {
  const pin = String(newPin || "").trim();
  if (pin.length < 4) throw new Error("PIN must be at least 4 characters");
  PropertiesService.getScriptProperties().setProperty("TEACHER_PIN", pin);
  resetAuthLockout();
  return { ok: true, message: "TEACHER_PIN updated in ScriptProperties" };
}

function resetAuthLockout() {
  const cache = CacheService.getScriptCache();
  cache.remove("teacher_auth_fail_count");
  cache.remove("teacher_auth_locked_until");
  try { SpreadsheetApp.getActiveSpreadsheet().toast("ปลดล็อกระบบยืนยันตัวตนคุณครูเรียบร้อยแล้ว", "สำเร็จ", 3); } catch (err) { Logger.log(err.message); }
  return { ok: true, message: "Auth lockout cleared" };
}

function setupAllSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const created = [];
  const colors = { Students_DB: "#193629", Name_base: "#264336", Login_Logs: "#374151", Scores_Log: "#1D4ED8", Certificates: "#B45309", Teacher_Config: "#4B5563" };
  Object.keys(SCHEMA).forEach(function (tabName) {
    let sh = ss.getSheetByName(tabName);
    if (!sh) { sh = ss.insertSheet(tabName); created.push(tabName); }
    if (sh.getLastRow() === 0) {
      const headers = SCHEMA[tabName];
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.getRange(1, 1, 1, headers.length).setBackground(colors[tabName] || "#264336").setFontColor("#FFFFFF").setFontWeight("bold").setFontSize(10).setHorizontalAlignment("center");
      sh.setFrozenRows(1);
      sh.getRange("A:C").setNumberFormat("@");
      if (tabName === TABS.STUDENTS) sh.getRange("G:G").setNumberFormat("@");
      if (tabName === TABS.CONFIG) {
        const nowIso = isoBangkokNow();
        sh.getRange(2, 1, 4, 4).setValues([
          ["PASSING_PERCENTAGE", "60", "เกณฑ์คะแนนผ่านรายหน่วย (%)", nowIso],
          ["ALLOW_RETAKE", "TRUE", "อนุญาตให้นักเรียนทำซ้ำเพื่อพัฒนาคะแนนได้", nowIso],
          ["CURRICULUM_GRADE", "มัธยมศึกษาปีที่ 6", "ระดับชั้นเป้าหมาย", nowIso],
          ["ENTITY_ID", ENTITY_ID, "รหัสหน่วยงาน", nowIso]
        ]);
      }
    }
  });
  SpreadsheetApp.flush();
  return { ok: true, createdTabs: created, message: "สร้างชีตที่ขาดเรียบร้อย (ข้อมูลเดิมปลอดภัย 100%)" };
}

function runMigrateSchemaDryRun() {
  SpreadsheetApp.getUi().alert("Dry-Run Preview:\n" + JSON.stringify(migrateSchema(true).plan, null, 2));
}

function runMigrateSchemaApply() {
  const res = migrateSchema(false);
  SpreadsheetApp.getUi().alert("Migration Complete:\nBackup: " + (res.backupName || "N/A") + "\n" + JSON.stringify(res.plan, null, 2));
}

function migrateSchema(dryRun) {
  const isDry = dryRun !== false;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const plan = {};
  let backupName = null;

  Object.keys(SCHEMA).forEach(function (tabName) {
    const sh = ss.getSheetByName(tabName);
    if (!sh) { plan[tabName] = { action: "create_tab", missingColumns: SCHEMA[tabName] }; return; }
    const existing = sh.getLastRow() > 0 ? sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(function (h) { return String(h || "").trim(); }) : [];
    const missing = SCHEMA[tabName].filter(function (col) { return existing.indexOf(col) === -1; });
    plan[tabName] = { action: missing.length ? "append_right" : "up_to_date", missingColumns: missing };
  });

  if (!isDry) {
    backupName = ss.getName() + "_Backup_" + Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd_HHmm");
    DriveApp.getFileById(ss.getId()).makeCopy(backupName);
    setupAllSheets();
    Object.keys(plan).forEach(function (tabName) {
      const p = plan[tabName];
      if (p.action === "append_right" && p.missingColumns.length > 0) {
        const sh = ss.getSheetByName(tabName);
        sh.getRange(1, sh.getLastColumn() + 1, 1, p.missingColumns.length).setValues([p.missingColumns]);
      }
    });
    SpreadsheetApp.flush();
  }
  return { ok: true, dryRun: isDry, backupName: backupName, plan: plan };
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const action = String(params.action || "pingHealth").trim();
  if (action === "pingHealth" || action === "ping") return handlePingHealth();
  if (action === "verifyEmail") return verifyStudentByEmail(normalizeEmail(params.email));
  if (action === "lookupStudent") return lookupStudentProgress(normalizeEmail(params.email));
  if (action === "getRoster") {
    if (!isValidTeacherToken(params.token)) return jsonResponse(false, "ERR_UNAUTHORIZED", "ต้องยืนยันตัวตนคุณครูก่อนดึงรายชื่อนักเรียน", null);
    return getRosterData();
  }
  return jsonResponse(false, "ERR_UNKNOWN_ACTION", "Unknown action: " + action, null);
}

function doPost(e) {
  let body;
  try { body = e && e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : (e && e.parameter) || {}; }
  catch (err) { return jsonResponse(false, "ERR_BAD_JSON", "Invalid JSON payload", null); }

  const action = String(body.action || "submitScore").trim();
  if (action === "verifyTeacherPin") return handleVerifyTeacherPin(body.pin);
  if (action === "logout") { revokeTeacherToken(body.token); return jsonResponse(true, "OK", "ออกจากระบบคุณครูเรียบร้อยแล้ว", null); }
  if (action === "getRoster") {
    if (!isValidTeacherToken(body.token)) return jsonResponse(false, "ERR_UNAUTHORIZED", "เซสชันคุณครูหมดอายุหรือไม่ถูกต้อง", null);
    return getRosterData();
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return jsonResponse(false, "ERR_LOCK_BUSY", "ระบบกำลังบันทึกข้อมูลอื่นอยู่ กรุณาลองใหม่อีกครั้ง", null);
  try {
    if (action === "submitScore") return recordStudentScore(body);
    if (action === "registerStudent") return registerOrUpdateStudent(body);
    if (action === "loginLog") return logStudentLogin(body);
    return jsonResponse(false, "ERR_UNKNOWN_ACTION", "Action not supported: " + action, null);
  } catch (err) {
    return jsonResponse(false, "ERR_SERVER", "เกิดข้อผิดพลาดในการบันทึกข้อมูล", { detail: err.message });
  } finally {
    lock.releaseLock();
  }
}

function handlePingHealth() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const missingTabs = Object.keys(SCHEMA).filter(function (name) { return !ss.getSheetByName(name); });
  return jsonResponse(true, "OK", "Get INVOLVED! M.6 Backend Online", {
    status: missingTabs.length === 0 ? "healthy" : "needs_setup",
    grade: "M.6", entityId: ENTITY_ID, sheetReady: missingTabs.length === 0,
    missingTabs: missingTabs, hasTeacherPin: Boolean(PropertiesService.getScriptProperties().getProperty("TEACHER_PIN"))
  });
}

function handleVerifyTeacherPin(rawPin) {
  const cache = CacheService.getScriptCache();
  const lockedUntil = Number(cache.get("teacher_auth_locked_until") || 0);
  const nowMs = Date.now();
  if (lockedUntil > nowMs) {
    const remainSec = Math.ceil((lockedUntil - nowMs) / 1000);
    return jsonResponse(false, "ERR_AUTH_LOCKED", "ลองรหัสผิดเกินกำหนด ล็อกชั่วคราวอีก " + remainSec + " วินาที", { retryAfterSec: remainSec });
  }
  const storedPin = String(PropertiesService.getScriptProperties().getProperty("TEACHER_PIN") || "").trim();
  if (!storedPin) return jsonResponse(false, "ERR_PIN_NOT_SET", "ยังไม่ได้ตั้งค่ารหัสผ่านคุณครูในเมนู TWP nex ม.6 > ตั้งค่ารหัสผ่านคุณครู", null);

  if (String(rawPin || "").trim() !== storedPin) {
    const fails = Number(cache.get("teacher_auth_fail_count") || 0) + 1;
    cache.put("teacher_auth_fail_count", String(fails), 300);
    if (fails >= 5) {
      cache.put("teacher_auth_locked_until", String(nowMs + 300000), 300);
      return jsonResponse(false, "ERR_AUTH_LOCKED", "กรอกรหัสผิดครบ 5 ครั้ง ล็อกชั่วคราว 5 นาที (Admin ใช้ resetAuthLockout)", { retryAfterSec: 300 });
    }
    return jsonResponse(false, "ERR_INVALID_PIN", "รหัสผ่านคุณครูไม่ถูกต้อง (เหลือโอกาสอีก " + (5 - fails) + " ครั้ง)", { remaining: 5 - fails });
  }
  cache.remove("teacher_auth_fail_count");
  cache.remove("teacher_auth_locked_until");
  const token = Utilities.getUuid();
  cache.put("teacher_token_" + token, "1", 3600);
  return jsonResponse(true, "OK", "ยืนยันตัวตนคุณครูสำเร็จ", { token: token, expiresIn: 3600 });
}

function isValidTeacherToken(token) {
  const clean = String(token || "").trim();
  return Boolean(clean && CacheService.getScriptCache().get("teacher_token_" + clean) === "1");
}

function revokeTeacherToken(token) {
  const clean = String(token || "").trim();
  if (clean) CacheService.getScriptCache().remove("teacher_token_" + clean);
}

function verifyStudentByEmail(email) {
  if (!isValidEmail(email)) return jsonResponse(false, "ERR_INVALID_EMAIL", "รูปแบบอีเมลไม่ถูกต้อง", null);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(TABS.STUDENTS);
  if (!sheet || sheet.getLastRow() <= 1) return jsonResponse(true, "OK", "ไม่พบอีเมลในฐานข้อมูลเดิม", { found: false, progress: emptyProgressMap() });

  const rows = sheet.getDataRange().getValues();
  const idx = mapHeaderIndexes(rows[0]);
  const emailCol = idx.email !== -1 ? idx.email : 6;
  for (let i = 1; i < rows.length; i++) {
    if (idx.is_deleted !== -1 && String(rows[i][idx.is_deleted]).toUpperCase() === "TRUE") continue;
    if (normalizeEmail(rows[i][emailCol]) === email) {
      const progressAll = buildAllProgressMap(ss);
      return jsonResponse(true, "OK", "ยืนยันตัวตนสำเร็จ", {
        found: true,
        student: {
          id: String(rows[i][idx.id !== -1 ? idx.id : 0] || "").trim(),
          nameThai: String(rows[i][idx.nameThai !== -1 ? idx.nameThai : 1] || "").trim(),
          nameEnglish: idx.nameEnglish !== -1 ? String(rows[i][idx.nameEnglish] || "").trim() : "",
          school: String(rows[i][idx.school !== -1 ? idx.school : 3] || "").trim(),
          room: String(rows[i][idx.room !== -1 ? idx.room : 5] || "").trim(),
          email: email
        },
        progress: progressAll[email] || emptyProgressMap()
      });
    }
  }
  return jsonResponse(true, "OK", "ยังไม่พบอีเมลในฐานข้อมูลเดิม", { found: false, progress: emptyProgressMap() });
}

function registerOrUpdateStudent(data) {
  const email = normalizeEmail(data.email);
  const nameThai = safeCell(data.nameThai || data.name, 120);
  const nameEnglish = safeCell(data.nameEnglish, 120);
  if (!isValidEmail(email) || !nameThai || !nameEnglish) return jsonResponse(false, "ERR_VALIDATION", "กรุณาระบุอีเมล ชื่อภาษาไทย และชื่อภาษาอังกฤษให้ครบถ้วน", null);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(TABS.STUDENTS);
  if (!sheet) return jsonResponse(false, "ERR_SHEET_MISSING", "กรุณารัน setupAllSheets ใน Google Sheets ก่อน", null);

  const nowIso = isoBangkokNow();
  const studentId = safeCell(data.studentId || data.id || ("STD-M6-" + Math.floor(100 + Math.random() * 900)), 40);
  const school = safeCell(data.school || "-", 120);
  const grade = safeCell(data.grade || "ม.6", 20);
  const room = safeCell(data.room || "-", 30);

  const lastRow = sheet.getLastRow();
  const headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  const emailCol = mapHeaderIndexes(headers).email !== -1 ? mapHeaderIndexes(headers).email : 6;
  let existingRow = -1;
  if (lastRow > 1) {
    const vals = sheet.getRange(2, emailCol + 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < vals.length; i++) {
      if (normalizeEmail(vals[i][0]) === email) { existingRow = i + 2; break; }
    }
  }

  const rowOut = buildRowByHeaders(headers, {
    "Student ID": studentId, "ชื่อ-นามสกุล (ไทย)": nameThai, "ชื่อ-นามสกุล": nameThai,
    "Full Name (English)": nameEnglish, "โรงเรียน": school, "ระดับชั้น": grade,
    "ห้อง": room, "อีเมล (Email)": email, "สถานะ (Status)": "Active",
    "วันที่ลงทะเบียน": isoBangkokDate(), "Entity_ID": ENTITY_ID,
    "is_deleted": false, "deleted_at": "", "deleted_by": "", "created_at": nowIso, "updated_at": nowIso
  });
  sheet.getRange(existingRow > 0 ? existingRow : lastRow + 1, 1, 1, rowOut.length).setValues([rowOut]);
  return jsonResponse(true, "OK", "ลงทะเบียนข้อมูลนักเรียนเรียบร้อยแล้ว", { student: { id: studentId, nameThai: nameThai, nameEnglish: nameEnglish, school: school, grade: grade, room: room, email: email } });
}

function recordStudentScore(data) {
  const requestId = String(data.requestId || "").trim();
  if (requestId) {
    const cache = CacheService.getScriptCache();
    if (cache.get("req_score_" + requestId)) return jsonResponse(true, "OK_DUPLICATE", "คำขอนี้ถูกบันทึกไปแล้ว", { duplicate: true });
    cache.put("req_score_" + requestId, "1", 300);
  }

  const unit = String(data.unit || "").trim().toLowerCase();
  const score = Number(data.score);
  const total = Number(data.total);
  if (VALID_UNITS.indexOf(unit) === -1 || isNaN(score) || isNaN(total) || total <= 0 || score < 0 || score > total) {
    return jsonResponse(false, "ERR_VALIDATION", "ข้อมูลคะแนนหรือบทเรียนไม่ถูกต้อง", null);
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(TABS.SCORES);
  if (!sheet) return jsonResponse(false, "ERR_SHEET_MISSING", "กรุณารัน setupAllSheets ใน Google Sheets ก่อน", null);

  const pct = Math.round((score / total) * 100);
  const isPassed = pct >= 60 ? "ผ่าน" : "ต้องพัฒนา";
  const nowIso = isoBangkokNow();
  const headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  const rowOut = buildRowByHeaders(headers, {
    "Timestamp": nowIso, "Student ID": safeCell(data.studentId || "GUEST", 40),
    "อีเมล": normalizeEmail(data.email) || "guest@student.twp",
    "ชื่อ-นามสกุล (ไทย)": safeCell(data.nameThai || data.name || "นักเรียน ม.6", 120),
    "ชื่อ-นามสกุล": safeCell(data.nameThai || data.name || "นักเรียน ม.6", 120),
    "Full Name (English)": safeCell(data.nameEnglish || "", 120),
    "โรงเรียน": safeCell(data.school || "-", 120), "ห้อง": safeCell(data.room || "-", 30),
    "Unit": unit, "คะแนนที่ได้ (Score)": score, "คะแนนเต็ม (Total)": total, "ร้อยละ (%)": pct, "สถานะผ่าน": isPassed,
    "รายละเอียดคำตอบ (JSON)": data.rawAnswers ? String(JSON.stringify(data.rawAnswers)).slice(0, 4000) : "",
    "ข้อความถึงคุณครู (Student Note)": safeCell(data.studentNote || data.note || "", 500),
    "request_id": requestId, "Entity_ID": ENTITY_ID, "is_deleted": false, "deleted_at": "", "deleted_by": "", "created_at": nowIso, "updated_at": nowIso
  });
  sheet.getRange(sheet.getLastRow() + 1, 1, 1, rowOut.length).setValues([rowOut]);
  return jsonResponse(true, "OK", "บันทึกคะแนน " + unit + " สำเร็จ", { unit: unit, score: score, total: total, percentage: pct, passed: isPassed });
}

function logStudentLogin(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(TABS.LOGIN_LOGS);
  if (!sheet) return jsonResponse(true, "OK", "Login log skipped", null);
  const headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  const rowOut = buildRowByHeaders(headers, {
    "Timestamp": isoBangkokNow(), "อีเมล": normalizeEmail(data.email) || "-",
    "ชื่อ-นามสกุล (ไทย)": safeCell(data.nameThai || data.name || "-", 120),
    "ชื่อ-นามสกุล": safeCell(data.nameThai || data.name || "-", 120),
    "Full Name (English)": safeCell(data.nameEnglish || "-", 120),
    "โรงเรียน": safeCell(data.school || "-", 120),
    "สถานะการล็อกอิน": safeCell(data.status || "Success", 40),
    "User Agent / Device": safeCell(data.device || "Browser", 100), "Entity_ID": ENTITY_ID
  });
  sheet.getRange(sheet.getLastRow() + 1, 1, 1, rowOut.length).setValues([rowOut]);
  return jsonResponse(true, "OK", "Login logged", null);
}

function getRosterData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(TABS.STUDENTS);
  if (!sheet || sheet.getLastRow() <= 1) return jsonResponse(true, "OK", "ยังไม่มีรายชื่อนักเรียน", { students: [] });

  const progressAll = buildAllProgressMap(ss); // Batch read Scores_Log ONCE
  const rows = sheet.getDataRange().getValues();
  const idx = mapHeaderIndexes(rows[0]);
  const students = [];
  for (let i = 1; i < rows.length; i++) {
    if (idx.is_deleted !== -1 && String(rows[i][idx.is_deleted]).toUpperCase() === "TRUE") continue;
    const email = normalizeEmail(rows[i][idx.email !== -1 ? idx.email : 6]);
    if (!email) continue;
    students.push({
      id: String(rows[i][idx.id !== -1 ? idx.id : 0] || ""),
      nameThai: String(rows[i][idx.nameThai !== -1 ? idx.nameThai : 1] || ""),
      nameEnglish: idx.nameEnglish !== -1 ? String(rows[i][idx.nameEnglish] || "") : "",
      school: String(rows[i][idx.school !== -1 ? idx.school : 3] || ""),
      room: String(rows[i][idx.room !== -1 ? idx.room : 5] || ""),
      email: email,
      progress: progressAll[email] || emptyProgressMap()
    });
  }
  return jsonResponse(true, "OK", "โหลดรายชื่อนักเรียนสำเร็จ", { students: students });
}

function lookupStudentProgress(email) {
  if (!isValidEmail(email)) return jsonResponse(false, "ERR_INVALID_EMAIL", "Email required", null);
  const progressAll = buildAllProgressMap(SpreadsheetApp.getActiveSpreadsheet());
  return jsonResponse(true, "OK", "โหลดผลคะแนนสำเร็จ", { email: email, progress: progressAll[email] || emptyProgressMap() });
}

function buildAllProgressMap(ss) {
  const map = {};
  const sheet = ss.getSheetByName(TABS.SCORES);
  if (!sheet || sheet.getLastRow() <= 1) return map;
  const rows = sheet.getDataRange().getValues();
  const h = rows[0].map(function (c) { return String(c || "").trim(); });
  const cEmail = h.indexOf("อีเมล"), cUnit = h.indexOf("Unit"), cScore = h.indexOf("คะแนนที่ได้ (Score)"),
        cTotal = h.indexOf("คะแนนเต็ม (Total)"), cPct = h.indexOf("ร้อยละ (%)"), cDel = h.indexOf("is_deleted");
  for (let i = 1; i < rows.length; i++) {
    if (cDel !== -1 && String(rows[i][cDel]).toUpperCase() === "TRUE") continue;
    const em = normalizeEmail(rows[i][cEmail !== -1 ? cEmail : 2]);
    const u = String(rows[i][cUnit !== -1 ? cUnit : 6] || "").trim().toLowerCase();
    if (!em || VALID_UNITS.indexOf(u) === -1) continue;
    if (!map[em]) map[em] = emptyProgressMap();
    map[em][u] = { done: true, score: Number(rows[i][cScore !== -1 ? cScore : 7] || 0), total: Number(rows[i][cTotal !== -1 ? cTotal : 8] || 0), pct: Number(rows[i][cPct !== -1 ? cPct : 9] || 0) };
  }
  return map;
}

function emptyProgressMap() {
  return { unit5: { done: false, score: 0, total: 13, pct: 0 }, unit6: { done: false, score: 0, total: 14, pct: 0 }, unit7: { done: false, score: 0, total: 13, pct: 0 }, unit8: { done: false, score: 0, total: 13, pct: 0 } };
}

function mapHeaderIndexes(headerRow) {
  const norm = headerRow.map(function (c) { return String(c || "").trim().toLowerCase(); });
  return {
    id: norm.findIndex(function (h) { return h.indexOf("student id") !== -1; }),
    nameThai: norm.findIndex(function (h) { return h.indexOf("ชื่อ-นามสกุล") !== -1; }),
    nameEnglish: norm.findIndex(function (h) { return h.indexOf("english") !== -1; }),
    school: norm.findIndex(function (h) { return h.indexOf("โรงเรียน") !== -1 || h.indexOf("school") !== -1; }),
    room: norm.findIndex(function (h) { return h.indexOf("ห้อง") !== -1 || h.indexOf("room") !== -1; }),
    email: norm.findIndex(function (h) { return h.indexOf("email") !== -1 || h.indexOf("อีเมล") !== -1; }),
    is_deleted: norm.indexOf("is_deleted")
  };
}

function buildRowByHeaders(headers, mapObj) {
  return headers.map(function (h) {
    const key = String(h || "").trim();
    return Object.prototype.hasOwnProperty.call(mapObj, key) ? mapObj[key] : "";
  });
}

function normalizeEmail(v) { return String(v || "").trim().toLowerCase(); }
function isValidEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "")); }
function safeCell(v, maxLen) { let s = String(v == null ? "" : v).trim().slice(0, maxLen || 200); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function isoBangkokNow() { return Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss+07:00"); }
function isoBangkokDate() { return Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd"); }

function jsonResponse(ok, code, message, data) {
  return ContentService.createTextOutput(JSON.stringify({
    ok: Boolean(ok), status: ok ? "success" : "error", code: code, message: message, data: data || null,
    meta: { appVersion: APP_VERSION, releaseDate: RELEASE_DATE, entityId: ENTITY_ID, timestamp: isoBangkokNow() }
  })).setMimeType(ContentService.MimeType.JSON);
}
