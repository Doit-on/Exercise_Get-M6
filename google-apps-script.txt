/**
 * Google Apps Script — TWP nex Get INVOLVED! M.6 Core Gateway (v2.4.0)
 * Entity: ENT-TWP | Database: TWP_GetInvolved_M6_Database | Master Standard v2.2.3
 * Pair with: TeacherCertService.gs (or paste combined google-apps-script.txt as 1 file)
 */

const APP_VERSION = "v2.4.0";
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
  Scores_Log: ["Timestamp", "Student ID", "อีเมล", "ชื่อ-นามสกุล (ไทย)", "Full Name (English)", "โรงเรียน", "ห้อง", "Unit", "คะแนนที่ได้ (Score)", "คะแนนเต็ม (Total)", "ร้อยละ (%)", "สถานะผ่าน", "รายละเอียดคำตอบ (JSON)", "ข้อความถึงคุณครู (Student Note)", "request_id", "Entity_ID", "is_deleted", "deleted_at", "deleted_by", "created_at", "updated_at", "note_status", "teacher_reply", "replied_at"],
  Certificates: ["Certificate ID", "Student ID", "ชื่อ-นามสกุล (ไทย)", "Full Name (English)", "โรงเรียน", "ระดับชั้น", "อีเมล", "วันที่อนุมัติ", "สถานะการปลดล็อก", "คะแนนเฉลี่ยสะสม", "Serial Hash", "Entity_ID", "is_deleted", "created_at", "updated_at"],
  Teacher_Config: ["Key", "Value", "คำอธิบาย", "updated_at"]
};

const DEFAULT_CFG = {
  AUTH_MODE: "WHITELIST_ONLY", SCORE_POLICY: "BEST", MAX_RETAKES: "0",
  PASSING_PERCENTAGE: "60", ALLOW_RETAKE: "TRUE", CERT_SIG_URL: "",
  CURRICULUM_GRADE: "มัธยมศึกษาปีที่ 6", ENTITY_ID: ENTITY_ID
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
      sh.getRange(1, 1, 1, headers.length).setValues([headers]).setBackground(colors[tabName] || "#264336").setFontColor("#FFFFFF").setFontWeight("bold").setFontSize(10).setHorizontalAlignment("center");
      sh.setFrozenRows(1);
      sh.getRange("A:C").setNumberFormat("@");
      if (tabName === TABS.STUDENTS) sh.getRange("G:G").setNumberFormat("@");
    }
  });
  ensureConfigDefaults(ss);
  SpreadsheetApp.flush();
  return { ok: true, createdTabs: created, message: "สร้างชีตที่ขาดเรียบร้อย (ข้อมูลเดิมปลอดภัย 100%)" };
}

function ensureConfigDefaults(ss) {
  const sh = ss.getSheetByName(TABS.CONFIG);
  if (!sh) return;
  const rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0] || "").trim(); }) : [];
  const desc = {
    AUTH_MODE: "โหมดเข้าสู่ระบบ (WHITELIST_ONLY หรือ OPEN_REGISTER)",
    SCORE_POLICY: "การคิดคะแนนเมื่อทำซ้ำ (BEST หรือ LATEST)",
    MAX_RETAKES: "จำกัดจำนวนครั้งทำซ้ำต่อบท (0 = ไม่จำกัด)",
    PASSING_PERCENTAGE: "เกณฑ์คะแนนผ่านรายหน่วย (%)",
    ALLOW_RETAKE: "อนุญาตให้ทำซ้ำ (TRUE/FALSE)",
    CERT_SIG_URL: "ลิงก์รูปลายเซ็นจริง HTTPS/Drive (เว้นว่างได้)",
    CURRICULUM_GRADE: "ระดับชั้นเป้าหมาย", ENTITY_ID: "รหัสหน่วยงาน"
  };
  const nowIso = isoBangkokNow();
  const toAdd = [];
  Object.keys(DEFAULT_CFG).forEach(function (k) {
    if (rows.indexOf(k) === -1) toAdd.push([k, DEFAULT_CFG[k], desc[k] || "", nowIso]);
  });
  if (toAdd.length > 0) sh.getRange(sh.getLastRow() + 1, 1, toAdd.length, 4).setValues(toAdd);
}

function runMigrateSchemaDryRun() { SpreadsheetApp.getUi().alert("Dry-Run Preview:\n" + JSON.stringify(migrateSchema(true).plan, null, 2)); }
function runMigrateSchemaApply() { const res = migrateSchema(false); SpreadsheetApp.getUi().alert("Migration Complete:\nBackup: " + (res.backupName || "N/A") + "\n" + JSON.stringify(res.plan, null, 2)); }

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
    ensureConfigDefaults(ss);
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
  if (action === "verifyCertificate") return verifyCertificateBySerial(String(params.serial || "").trim());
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

  const teacherOnly = ["getRoster", "getStudentNotes", "resolveStudentNote", "updateTeacherConfig", "addStudentByTeacher", "getTeacherConfig"];
  if (teacherOnly.indexOf(action) !== -1 && !isValidTeacherToken(body.token)) {
    return jsonResponse(false, "ERR_UNAUTHORIZED", "เซสชันคุณครูหมดอายุหรือไม่ถูกต้อง", null);
  }
  if (action === "getRoster") return getRosterData();
  if (action === "getStudentNotes") return getStudentNotes();
  if (action === "getTeacherConfig") return jsonResponse(true, "OK", "โหลดตั้งค่าระบบสำเร็จ", { config: getConfigMap(SpreadsheetApp.getActiveSpreadsheet()) });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return jsonResponse(false, "ERR_LOCK_BUSY", "ระบบกำลังบันทึกข้อมูลอื่นอยู่ กรุณาลองใหม่อีกครั้ง", null);
  try {
    if (action === "submitScore") return recordStudentScore(body);
    if (action === "registerStudent") return registerOrUpdateStudent(body, false);
    if (action === "addStudentByTeacher") return registerOrUpdateStudent(body, true);
    if (action === "loginLog") return logStudentLogin(body);
    if (action === "resolveStudentNote") return resolveStudentNote(body);
    if (action === "updateTeacherConfig") return updateTeacherConfig(body.config || {});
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
  const cfg = getConfigMap(ss);
  return jsonResponse(true, "OK", "Get INVOLVED! M.6 Backend Online", {
    status: missingTabs.length === 0 ? "healthy" : "needs_setup",
    grade: "M.6", entityId: ENTITY_ID, sheetReady: missingTabs.length === 0,
    missingTabs: missingTabs, hasTeacherPin: Boolean(PropertiesService.getScriptProperties().getProperty("TEACHER_PIN")),
    policy: {
      authMode: cfg.AUTH_MODE, scorePolicy: cfg.SCORE_POLICY,
      maxRetakes: Number(cfg.MAX_RETAKES || 0), passingPct: Number(cfg.PASSING_PERCENTAGE || 60),
      certSigUrl: cfg.CERT_SIG_URL || ""
    }
  });
}

function handleVerifyTeacherPin(rawPin) {
  const cache = CacheService.getScriptCache();
  const lockedUntil = Number(cache.get("teacher_auth_locked_until") || 0);
  const nowMs = Date.now();
  if (lockedUntil > nowMs) return jsonResponse(false, "ERR_AUTH_LOCKED", "ลองรหัสผิดเกินกำหนด ล็อกชั่วคราวอีก " + Math.ceil((lockedUntil - nowMs) / 1000) + " วินาที", null);
  const storedPin = String(PropertiesService.getScriptProperties().getProperty("TEACHER_PIN") || "").trim();
  if (!storedPin) return jsonResponse(false, "ERR_PIN_NOT_SET", "ยังไม่ได้ตั้งค่ารหัสผ่านคุณครูในเมนู TWP nex ม.6 > ตั้งค่ารหัสผ่านคุณครู", null);
  if (String(rawPin || "").trim() !== storedPin) {
    const fails = Number(cache.get("teacher_auth_fail_count") || 0) + 1;
    cache.put("teacher_auth_fail_count", String(fails), 300);
    if (fails >= 5) {
      cache.put("teacher_auth_locked_until", String(nowMs + 300000), 300);
      return jsonResponse(false, "ERR_AUTH_LOCKED", "กรอกรหัสผิดครบ 5 ครั้ง ล็อกชั่วคราว 5 นาที (Admin ใช้ resetAuthLockout)", null);
    }
    return jsonResponse(false, "ERR_INVALID_PIN", "รหัสผ่านคุณครูไม่ถูกต้อง (เหลือโอกาสอีก " + (5 - fails) + " ครั้ง)", { remaining: 5 - fails });
  }
  cache.remove("teacher_auth_fail_count");
  cache.remove("teacher_auth_locked_until");
  const token = Utilities.getUuid();
  cache.put("teacher_token_" + token, "1", 3600);
  return jsonResponse(true, "OK", "ยืนยันตัวตนคุณครูสำเร็จ", { token: token, expiresIn: 3600 });
}

function isValidTeacherToken(token) { const clean = String(token || "").trim(); return Boolean(clean && CacheService.getScriptCache().get("teacher_token_" + clean) === "1"); }
function revokeTeacherToken(token) { const clean = String(token || "").trim(); if (clean) CacheService.getScriptCache().remove("teacher_token_" + clean); }

function verifyStudentByEmail(email) {
  if (!isValidEmail(email)) return jsonResponse(false, "ERR_INVALID_EMAIL", "รูปแบบอีเมลไม่ถูกต้อง", null);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cfg = getConfigMap(ss);
  const sheet = ss.getSheetByName(TABS.STUDENTS);
  if (!sheet || sheet.getLastRow() <= 1) {
    return jsonResponse(true, "OK", cfg.AUTH_MODE === "WHITELIST_ONLY" ? "ไม่พบอีเมลในรายชื่อผู้สมัคร ม.6 กรุณาติดต่อคุณครูผู้สอน" : "ยังไม่พบอีเมลในระบบ สามารถลงทะเบียนใหม่ได้", { found: false, authMode: cfg.AUTH_MODE, progress: emptyProgressMap(), replies: [] });
  }
  const rows = sheet.getDataRange().getValues();
  const idx = mapHeaderIndexes(rows[0]);
  const emailCol = idx.email !== -1 ? idx.email : 6;
  for (let i = 1; i < rows.length; i++) {
    if (idx.is_deleted !== -1 && String(rows[i][idx.is_deleted]).toUpperCase() === "TRUE") continue;
    if (normalizeEmail(rows[i][emailCol]) === email) {
      const scoreInfo = buildAllProgressAndReplies(ss, cfg.SCORE_POLICY);
      return jsonResponse(true, "OK", "ยืนยันตัวตนสำเร็จ", {
        found: true, authMode: cfg.AUTH_MODE,
        student: {
          id: String(rows[i][idx.id !== -1 ? idx.id : 0] || "").trim(),
          nameThai: String(rows[i][idx.nameThai !== -1 ? idx.nameThai : 1] || "").trim(),
          nameEnglish: idx.nameEnglish !== -1 ? String(rows[i][idx.nameEnglish] || "").trim() : "",
          school: String(rows[i][idx.school !== -1 ? idx.school : 3] || "").trim(),
          room: String(rows[i][idx.room !== -1 ? idx.room : 5] || "").trim(),
          email: email
        },
        progress: scoreInfo.progress[email] || emptyProgressMap(),
        replies: scoreInfo.replies[email] || [],
        certificate: findCertificateByEmail(ss, email)
      });
    }
  }
  return jsonResponse(true, "OK", cfg.AUTH_MODE === "WHITELIST_ONLY" ? "ไม่พบอีเมลนี้ในรายชื่อผู้สมัคร ม.6 กรุณาตรวจสอบการสะกดหรือติดต่อคุณครูผู้สอน" : "ยังไม่พบอีเมลในระบบเดิม กรุณากรอกชื่อไทย–อังกฤษเพื่อลงทะเบียน", { found: false, authMode: cfg.AUTH_MODE, progress: emptyProgressMap(), replies: [] });
}

function registerOrUpdateStudent(data, isTeacherAction) {
  const email = normalizeEmail(data.email);
  const nameThai = safeCell(data.nameThai || data.name, 120);
  const nameEnglish = safeCell(data.nameEnglish, 120);
  if (!isValidEmail(email) || !nameThai || !nameEnglish) return jsonResponse(false, "ERR_VALIDATION", "กรุณาระบุอีเมล ชื่อภาษาไทย และชื่อภาษาอังกฤษให้ครบถ้วน", null);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cfg = getConfigMap(ss);
  const sheet = ss.getSheetByName(TABS.STUDENTS);
  if (!sheet) return jsonResponse(false, "ERR_SHEET_MISSING", "กรุณารัน setupAllSheets ใน Google Sheets ก่อน", null);

  const lastRow = sheet.getLastRow();
  const headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  const emailCol = mapHeaderIndexes(headers).email !== -1 ? mapHeaderIndexes(headers).email : 6;
  let existingRow = -1;
  if (lastRow > 1) {
    const vals = sheet.getRange(2, emailCol + 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < vals.length; i++) { if (normalizeEmail(vals[i][0]) === email) { existingRow = i + 2; break; } }
  }
  if (!isTeacherAction && cfg.AUTH_MODE === "WHITELIST_ONLY" && existingRow === -1) {
    return jsonResponse(false, "ERR_NOT_WHITELISTED", "ไม่อนุญาตให้ลงทะเบียนเอง (โหมดเฉพาะผู้สมัครใน Google Sheet) กรุณาติดต่อคุณครูผู้สอน", null);
  }

  const nowIso = isoBangkokNow();
  const studentId = safeCell(data.studentId || data.id || ("STD-M6-" + Math.floor(100 + Math.random() * 900)), 40);
  const school = safeCell(data.school || "-", 120);
  const grade = safeCell(data.grade || "ม.6", 20);
  const room = safeCell(data.room || "-", 30);
  const rowOut = buildRowByHeaders(headers, {
    "Student ID": studentId, "ชื่อ-นามสกุล (ไทย)": nameThai, "ชื่อ-นามสกุล": nameThai,
    "Full Name (English)": nameEnglish, "โรงเรียน": school, "ระดับชั้น": grade,
    "ห้อง": room, "อีเมล (Email)": email, "สถานะ (Status)": "Active",
    "วันที่ลงทะเบียน": isoBangkokDate(), "Entity_ID": ENTITY_ID,
    "is_deleted": false, "deleted_at": "", "deleted_by": "", "created_at": nowIso, "updated_at": nowIso
  });
  sheet.getRange(existingRow > 0 ? existingRow : lastRow + 1, 1, 1, rowOut.length).setValues([rowOut]);
  return jsonResponse(true, "OK", existingRow > 0 ? "อัปเดตข้อมูลนักเรียนเรียบร้อยแล้ว" : "เพิ่มรายชื่อนักเรียนเรียบร้อยแล้ว", { student: { id: studentId, nameThai: nameThai, nameEnglish: nameEnglish, school: school, grade: grade, room: room, email: email } });
}

function recordStudentScore(data) {
  const requestId = String(data.requestId || "").trim();
  if (requestId) {
    const cache = CacheService.getScriptCache();
    if (cache.get("req_score_" + requestId)) return jsonResponse(true, "OK_DUPLICATE", "คำขอนี้ถูกบันทึกไปแล้ว", { duplicate: true });
    cache.put("req_score_" + requestId, "1", 300);
  }
  const unit = String(data.unit || "").trim().toLowerCase();
  const score = Number(data.score), total = Number(data.total);
  if (VALID_UNITS.indexOf(unit) === -1 || isNaN(score) || isNaN(total) || total <= 0 || score < 0 || score > total) {
    return jsonResponse(false, "ERR_VALIDATION", "ข้อมูลคะแนนหรือบทเรียนไม่ถูกต้อง", null);
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cfg = getConfigMap(ss);
  const sheet = ss.getSheetByName(TABS.SCORES);
  if (!sheet) return jsonResponse(false, "ERR_SHEET_MISSING", "กรุณารัน setupAllSheets ใน Google Sheets ก่อน", null);

  const email = normalizeEmail(data.email) || "guest@student.twp";
  const maxRetakes = Number(cfg.MAX_RETAKES || 0);
  const scoreInfoBefore = buildAllProgressAndReplies(ss, cfg.SCORE_POLICY);
  const prevUnit = (scoreInfoBefore.progress[email] && scoreInfoBefore.progress[email][unit]) || { attempts: 0 };
  const noteText = safeCell(data.studentNote || data.note || "", 500);
  if (maxRetakes > 0 && !noteText && Number(prevUnit.attempts || 0) >= maxRetakes) {
    return jsonResponse(false, "ERR_MAX_RETAKES", "คุณทำแบบฝึกหัดบทนี้ครบจำนวนครั้งที่กำหนดแล้ว (" + maxRetakes + " ครั้ง)", { attempts: prevUnit.attempts, maxRetakes: maxRetakes });
  }

  const pct = Math.round((score / total) * 100);
  const isPassed = pct >= Number(cfg.PASSING_PERCENTAGE || 60) ? "ผ่าน" : "ต้องพัฒนา";
  const nowIso = isoBangkokNow();
  const headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  const rowOut = buildRowByHeaders(headers, {
    "Timestamp": nowIso, "Student ID": safeCell(data.studentId || "GUEST", 40), "อีเมล": email,
    "ชื่อ-นามสกุล (ไทย)": safeCell(data.nameThai || data.name || "นักเรียน ม.6", 120),
    "ชื่อ-นามสกุล": safeCell(data.nameThai || data.name || "นักเรียน ม.6", 120),
    "Full Name (English)": safeCell(data.nameEnglish || "", 120),
    "โรงเรียน": safeCell(data.school || "-", 120), "ห้อง": safeCell(data.room || "-", 30),
    "Unit": unit, "คะแนนที่ได้ (Score)": score, "คะแนนเต็ม (Total)": total, "ร้อยละ (%)": pct, "สถานะผ่าน": isPassed,
    "รายละเอียดคำตอบ (JSON)": data.rawAnswers ? String(JSON.stringify(data.rawAnswers)).slice(0, 4000) : "",
    "ข้อความถึงคุณครู (Student Note)": noteText, "request_id": requestId, "Entity_ID": ENTITY_ID,
    "is_deleted": false, "deleted_at": "", "deleted_by": "", "created_at": nowIso, "updated_at": nowIso,
    "note_status": noteText ? "รอตอบ" : "", "teacher_reply": "", "replied_at": ""
  });
  sheet.getRange(sheet.getLastRow() + 1, 1, 1, rowOut.length).setValues([rowOut]);

  const scoreInfoAfter = buildAllProgressAndReplies(ss, cfg.SCORE_POLICY);
  const stProg = scoreInfoAfter.progress[email] || emptyProgressMap();
  let cert = null;
  if (email !== "guest@student.twp" && VALID_UNITS.every(function (u) { return stProg[u] && stProg[u].done; })) {
    cert = upsertCertificateRecord(ss, {
      id: safeCell(data.studentId || "GUEST", 40), email: email,
      nameThai: safeCell(data.nameThai || data.name || "", 120),
      nameEnglish: safeCell(data.nameEnglish || "", 120),
      school: safeCell(data.school || "-", 120)
    }, stProg);
  }
  return jsonResponse(true, "OK", "บันทึกคะแนน " + unit + " สำเร็จ", { unit: unit, score: score, total: total, percentage: pct, passed: isPassed, progress: stProg, certificate: cert });
}


/**
 * Google Apps Script — TWP nex M.6 Certificates, Teacher Inbox, Roster & Helpers (v2.4.0)
 * Pair with: Code.gs
 */

function upsertCertificateRecord(ss, student, progressMap) {
  const sheet = ss.getSheetByName(TABS.CERTS);
  if (!sheet) return null;
  const avgPct = Math.round(VALID_UNITS.reduce(function (acc, u) { return acc + Number((progressMap[u] && progressMap[u].pct) || 0); }, 0) / 4);
  const serial = buildSerialHash(student.id, student.email);
  const certId = serial.replace("TWP-M6-CERT-", "CERT-M6-");
  const todayIso = isoBangkokDate();
  const nowIso = isoBangkokNow();
  const headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  const emailCol = headers.indexOf("อีเมล");
  let existingRow = -1;
  if (sheet.getLastRow() > 1 && emailCol !== -1) {
    const vals = sheet.getRange(2, emailCol + 1, sheet.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < vals.length; i++) { if (normalizeEmail(vals[i][0]) === student.email) { existingRow = i + 2; break; } }
  }
  const rowOut = buildRowByHeaders(headers, {
    "Certificate ID": certId, "Student ID": student.id, "ชื่อ-นามสกุล (ไทย)": student.nameThai,
    "Full Name (English)": student.nameEnglish, "โรงเรียน": student.school, "ระดับชั้น": "ม.6",
    "อีเมล": student.email, "วันที่อนุมัติ": todayIso, "สถานะการปลดล็อก": "Issued",
    "คะแนนเฉลี่ยสะสม": avgPct, "Serial Hash": serial, "Entity_ID": ENTITY_ID,
    "is_deleted": false, "created_at": nowIso, "updated_at": nowIso
  });
  sheet.getRange(existingRow > 0 ? existingRow : sheet.getLastRow() + 1, 1, 1, rowOut.length).setValues([rowOut]);
  return { certId: certId, serial: serial, issuedDate: todayIso, avgPct: avgPct, status: "Issued" };
}

function verifyCertificateBySerial(serial) {
  if (!serial) return jsonResponse(false, "ERR_VALIDATION", "กรุณาระบุรหัส Serial เกียรติบัตร", null);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(TABS.CERTS);
  if (!sheet || sheet.getLastRow() <= 1) return jsonResponse(true, "OK", "ไม่พบรหัสเกียรติบัตรนี้ในระบบ", { valid: false });
  const rows = sheet.getDataRange().getValues();
  const h = rows[0].map(function (c) { return String(c || "").trim(); });
  const cSerial = h.indexOf("Serial Hash"), cCertId = h.indexOf("Certificate ID"), cDel = h.indexOf("is_deleted");
  const target = serial.toUpperCase();
  for (let i = 1; i < rows.length; i++) {
    if (cDel !== -1 && String(rows[i][cDel]).toUpperCase() === "TRUE") continue;
    const rowSer = String(rows[i][cSerial !== -1 ? cSerial : 10] || "").trim().toUpperCase();
    const rowCid = String(rows[i][cCertId !== -1 ? cCertId : 0] || "").trim().toUpperCase();
    if (rowSer === target || rowCid === target) {
      return jsonResponse(true, "OK", "ยืนยันเกียรติบัตรฉบับจริงสำเร็จ", {
        valid: true,
        certificate: {
          certId: rows[i][0], nameThai: rows[i][2], nameEnglish: rows[i][3],
          school: rows[i][4], grade: rows[i][5], issuedDate: String(rows[i][7] || ""),
          avgPct: Number(rows[i][9] || 0), serial: rows[i][10]
        }
      });
    }
  }
  return jsonResponse(true, "OK", "ไม่พบรหัสเกียรติบัตรนี้ในทะเบียน TWP nex ม.6", { valid: false });
}

function findCertificateByEmail(ss, email) {
  const sheet = ss.getSheetByName(TABS.CERTS);
  if (!sheet || sheet.getLastRow() <= 1) return null;
  const rows = sheet.getDataRange().getValues();
  const cEmail = rows[0].indexOf("อีเมล");
  for (let i = 1; i < rows.length; i++) {
    if (normalizeEmail(rows[i][cEmail !== -1 ? cEmail : 6]) === email) {
      return { certId: rows[i][0], serial: rows[i][10], issuedDate: String(rows[i][7] || ""), avgPct: Number(rows[i][9] || 0), status: rows[i][8] };
    }
  }
  return null;
}

function getStudentNotes() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(TABS.SCORES);
  if (!sheet || sheet.getLastRow() <= 1) return jsonResponse(true, "OK", "ยังไม่มีข้อความจากนักเรียน", { notes: [] });
  const rows = sheet.getDataRange().getValues();
  const h = rows[0].map(function (c) { return String(c || "").trim(); });
  const cNote = h.indexOf("ข้อความถึงคุณครู (Student Note)");
  if (cNote === -1) return jsonResponse(true, "OK", "ยังไม่มีคอลัมน์ข้อความ (กรุณารัน Backup & Migrate)", { notes: [] });
  const cStat = h.indexOf("note_status"), cReply = h.indexOf("teacher_reply"), cRepAt = h.indexOf("replied_at"), cDel = h.indexOf("is_deleted");
  const notes = [];
  for (let i = rows.length - 1; i >= 1; i--) {
    if (cDel !== -1 && String(rows[i][cDel]).toUpperCase() === "TRUE") continue;
    const txt = String(rows[i][cNote] || "").trim();
    if (!txt) continue;
    notes.push({
      rowNumber: i + 1, timestamp: String(rows[i][0] || ""), studentId: String(rows[i][1] || ""),
      email: String(rows[i][2] || ""), nameThai: String(rows[i][3] || ""), nameEnglish: String(rows[i][4] || ""),
      room: String(rows[i][6] || ""), unit: String(rows[i][7] || ""),
      score: Number(rows[i][8] || 0), total: Number(rows[i][9] || 0), note: txt,
      status: cStat !== -1 && rows[i][cStat] ? String(rows[i][cStat]) : "รอตอบ",
      teacherReply: cReply !== -1 ? String(rows[i][cReply] || "") : "",
      repliedAt: cRepAt !== -1 ? String(rows[i][cRepAt] || "") : ""
    });
  }
  return jsonResponse(true, "OK", "โหลดกล่องข้อความสำเร็จ", { notes: notes });
}

function resolveStudentNote(data) {
  const rowNum = Number(data.rowNumber || 0);
  const reply = safeCell(data.teacherReply || "", 500);
  if (rowNum < 2) return jsonResponse(false, "ERR_VALIDATION", "ระบุแถวข้อความไม่ถูกต้อง", null);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(TABS.SCORES);
  if (!sheet || rowNum > sheet.getLastRow()) return jsonResponse(false, "ERR_NOT_FOUND", "ไม่พบข้อความที่ระบุ", null);
  const h = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (c) { return String(c || "").trim(); });
  const cStat = h.indexOf("note_status"), cReply = h.indexOf("teacher_reply"), cRepAt = h.indexOf("replied_at");
  if (cStat === -1 || cReply === -1) return jsonResponse(false, "ERR_SCHEMA_OUTDATED", "กรุณารันเมนู Backup & Migrate ใน Google Sheets ก่อนครับ", null);
  const nowIso = isoBangkokNow();
  sheet.getRange(rowNum, cStat + 1).setValue("ตอบแล้ว");
  sheet.getRange(rowNum, cReply + 1).setValue(reply || "รับทราบและให้คำแนะนำแล้ว");
  if (cRepAt !== -1) sheet.getRange(rowNum, cRepAt + 1).setValue(nowIso);
  return jsonResponse(true, "OK", "บันทึกคำตอบและเปลี่ยนสถานะเป็นตอบแล้วเรียบร้อย", { rowNumber: rowNum, repliedAt: nowIso });
}

function updateTeacherConfig(updates) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureConfigDefaults(ss);
  const sh = ss.getSheetByName(TABS.CONFIG);
  const allowed = ["AUTH_MODE", "SCORE_POLICY", "MAX_RETAKES", "PASSING_PERCENTAGE", "CERT_SIG_URL"];
  const rows = sh.getDataRange().getValues();
  const nowIso = isoBangkokNow();
  Object.keys(updates).forEach(function (k) {
    if (allowed.indexOf(k) === -1) return;
    const val = safeCell(updates[k], 300);
    let found = false;
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === k) { sh.getRange(i + 1, 2, 1, 3).setValues([[val, rows[i][2], nowIso]]); found = true; break; }
    }
    if (!found) sh.getRange(sh.getLastRow() + 1, 1, 1, 4).setValues([[k, val, "", nowIso]]);
  });
  return jsonResponse(true, "OK", "บันทึกการตั้งค่าระบบเรียบร้อยแล้ว", { config: getConfigMap(ss) });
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
    "โรงเรียน": safeCell(data.school || "-", 120), "สถานะการล็อกอิน": safeCell(data.status || "Success", 40),
    "User Agent / Device": safeCell(data.device || "Browser", 100), "Entity_ID": ENTITY_ID
  });
  sheet.getRange(sheet.getLastRow() + 1, 1, 1, rowOut.length).setValues([rowOut]);
  return jsonResponse(true, "OK", "Login logged", null);
}

function getRosterData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cfg = getConfigMap(ss);
  const sheet = ss.getSheetByName(TABS.STUDENTS);
  if (!sheet || sheet.getLastRow() <= 1) return jsonResponse(true, "OK", "ยังไม่มีรายชื่อนักเรียน", { students: [], config: cfg });
  const scoreInfo = buildAllProgressAndReplies(ss, cfg.SCORE_POLICY);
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
      email: email, progress: scoreInfo.progress[email] || emptyProgressMap()
    });
  }
  return jsonResponse(true, "OK", "โหลดรายชื่อนักเรียนสำเร็จ", { students: students, config: cfg });
}

function lookupStudentProgress(email) {
  if (!isValidEmail(email)) return jsonResponse(false, "ERR_INVALID_EMAIL", "Email required", null);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cfg = getConfigMap(ss);
  const scoreInfo = buildAllProgressAndReplies(ss, cfg.SCORE_POLICY);
  return jsonResponse(true, "OK", "โหลดผลคะแนนสำเร็จ", { email: email, progress: scoreInfo.progress[email] || emptyProgressMap(), replies: scoreInfo.replies[email] || [] });
}

function buildAllProgressAndReplies(ss, scorePolicy) {
  const progress = {}, replies = {};
  const sheet = ss.getSheetByName(TABS.SCORES);
  if (!sheet || sheet.getLastRow() <= 1) return { progress: progress, replies: replies };
  const rows = sheet.getDataRange().getValues();
  const h = rows[0].map(function (c) { return String(c || "").trim(); });
  const cEmail = h.indexOf("อีเมล"), cUnit = h.indexOf("Unit"), cScore = h.indexOf("คะแนนที่ได้ (Score)"),
        cTotal = h.indexOf("คะแนนเต็ม (Total)"), cPct = h.indexOf("ร้อยละ (%)"), cDel = h.indexOf("is_deleted"),
        cNote = h.indexOf("ข้อความถึงคุณครู (Student Note)"), cReply = h.indexOf("teacher_reply"), cRepAt = h.indexOf("replied_at");
  for (let i = 1; i < rows.length; i++) {
    if (cDel !== -1 && String(rows[i][cDel]).toUpperCase() === "TRUE") continue;
    const em = normalizeEmail(rows[i][cEmail !== -1 ? cEmail : 2]);
    const u = String(rows[i][cUnit !== -1 ? cUnit : 7] || "").trim().toLowerCase();
    if (!em) continue;
    if (VALID_UNITS.indexOf(u) !== -1) {
      if (!progress[em]) progress[em] = emptyProgressMap();
      const sc = Number(rows[i][cScore !== -1 ? cScore : 8] || 0);
      const tot = Number(rows[i][cTotal !== -1 ? cTotal : 9] || 0);
      const pct = Number(rows[i][cPct !== -1 ? cPct : 10] || 0);
      const cur = progress[em][u];
      const nextAttempts = Number(cur.attempts || 0) + 1;
      const shouldUpdate = !cur.done || scorePolicy === "LATEST" || sc >= Number(cur.score || 0);
      progress[em][u] = shouldUpdate
        ? { done: true, score: sc, total: tot, pct: pct, attempts: nextAttempts }
        : { done: true, score: cur.score, total: cur.total, pct: cur.pct, attempts: nextAttempts };
    }
    if (cReply !== -1 && String(rows[i][cReply] || "").trim()) {
      if (!replies[em]) replies[em] = [];
      replies[em].push({ unit: u, note: cNote !== -1 ? String(rows[i][cNote] || "") : "", reply: String(rows[i][cReply]), repliedAt: cRepAt !== -1 ? String(rows[i][cRepAt] || "") : "" });
    }
  }
  return { progress: progress, replies: replies };
}

function getConfigMap(ss) {
  const out = Object.assign({}, DEFAULT_CFG);
  const sh = ss.getSheetByName(TABS.CONFIG);
  if (!sh || sh.getLastRow() <= 1) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) {
    const k = String(r[0] || "").trim();
    if (k) out[k] = String(r[1] == null ? "" : r[1]).trim();
  });
  return out;
}

function emptyProgressMap() {
  return { unit5: { done: false, score: 0, total: 13, pct: 0, attempts: 0 }, unit6: { done: false, score: 0, total: 14, pct: 0, attempts: 0 }, unit7: { done: false, score: 0, total: 13, pct: 0, attempts: 0 }, unit8: { done: false, score: 0, total: 13, pct: 0, attempts: 0 } };
}

function buildSerialHash(studentId, email) {
  const seed = String(studentId || "") + "|" + normalizeEmail(email);
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
  return "TWP-M6-CERT-" + Utilities.formatDate(new Date(), TIMEZONE, "yyyy") + "-" + String(Math.abs(hash) % 100000).padStart(5, "0");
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

function buildRowByHeaders(headers, mapObj) { return headers.map(function (h) { const k = String(h || "").trim(); return Object.prototype.hasOwnProperty.call(mapObj, k) ? mapObj[k] : ""; }); }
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
