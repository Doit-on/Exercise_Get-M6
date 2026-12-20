/**
 * Google Apps Script — TWP nex M.6 Certificates, Teacher Inbox, Roster & Helpers (v2.4.1)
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
