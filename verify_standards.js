// =========================================================================
// Automated Standards Gate — Master Standard v2.2.3 (0 FAIL Mandatory)
// Run: node verify_standards.js
// =========================================================================
'use strict';

const fs = require('fs');
const path = require('path');

const root = __dirname;
let fails = 0;
let passes = 0;

function check(name, condition, detail) {
  if (condition) { passes++; console.log(`[PASS] ${name}`); }
  else { fails++; console.error(`[FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gsCore = fs.readFileSync(path.join(root, 'Code.gs'), 'utf8');
const gsSvc = fs.readFileSync(path.join(root, 'TeacherCertService.gs'), 'utf8');
const gsAll = gsCore + '\n' + gsSvc;
const verJson = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const statusMd = fs.readFileSync(path.join(root, 'PROJECT_STATUS.md'), 'utf8');
const configJs = fs.readFileSync(path.join(root, 'assets/js/config.js'), 'utf8');

const clientJsFiles = [
  'm6_units_data.js', 'assets/js/config.js', 'assets/js/api.js', 'assets/js/summary.js',
  'assets/js/exercise.js', 'assets/js/certificate.js', 'assets/js/inbox.js', 'assets/js/teacher.js', 'assets/js/app.js'
];

const budgetFiles = [
  'index.html', 'Code.gs', 'TeacherCertService.gs', 'assets/css/styles.css',
  'assets/js/config.js', 'assets/js/api.js', 'assets/js/summary.js', 'assets/js/exercise.js',
  'assets/js/certificate.js', 'assets/js/inbox.js', 'assets/js/teacher.js', 'assets/js/app.js'
];

// 1. Line budget check (<= 500 soft budget, well below 900 hard ceiling)
budgetFiles.forEach(f => {
  const lines = fs.readFileSync(path.join(root, f), 'utf8').split(/\r?\n/).length;
  check(`Line budget <= 500: ${f} (${lines} lines)`, lines <= 500, `Got ${lines} lines`);
});

// 2. JS Syntax check
clientJsFiles.concat(['google-apps-script.js']).forEach(f => {
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  let ok = true, msg = '';
  try { new Function(src); } catch (err) { ok = false; msg = err.message; }
  check(`Zero syntax errors: ${f}`, ok, msg);
});

// 3. Zero Secrets, Zero Hardcoded PIN, Zero PDPA Leak Files
const allClient = html + clientJsFiles.map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
check('No hardcoded API keys (AIza/AQ.)', !/(AIza[0-9A-Za-z\-_]{20,}|AQ\.[0-9A-Za-z\-_]+)/.test(allClient + gsAll));
check('No hardcoded Teacher PIN or admin backdoor in client', !/(teacherPin\s*=\s*["']|twpm6admin2026|PIN:\s*1234)/i.test(allClient));
check('Leaked 53-student roster files removed from assets/', !fs.existsSync(path.join(root, 'assets/students_roster_53.xlsx')) && !fs.existsSync(path.join(root, 'assets/students_roster_template.csv')));
check('New TWP nex logo exists & referenced', fs.existsSync(path.join(root, 'assets/twp-nex-logo.png')) && html.includes('assets/twp-nex-logo.png'));

// 4. Security, CSP, XSS, PDPA UI & A11y
check('CSP meta tag present', /http-equiv=["']Content-Security-Policy["']/i.test(html));
check('escapeHtml() present in client', /function escapeHtml/.test(configJs));
check('No mode: "no-cors" silent failures', !/no-cors/i.test(allClient));
check('No non-whitelisted CDN (unpkg / via.placeholder)', !/(unpkg\.com|via\.placeholder\.com)/i.test(html));
check('viewport-fit=cover enabled & user-scalable=no removed', /viewport-fit=cover/i.test(html) && !/user-scalable=no/i.test(html));
check('PDPA Privacy Notice badge, modal & anti-PII warning present', html.includes('pdpaModal') && html.includes('มาตรฐานคุ้มครองข้อมูลส่วนบุคคล (PDPA)') && html.includes('ระบบนี้ไม่มีนโยบายขอเลขประจำตัวประชาชน'));
check('Zero empty catch blocks', !/catch\s*\([^)]*\)\s*\{\s*\}/.test(allClient + gsAll));

// 5. GAS Architecture, Zero-Destruction & v2.4.0 Production Features
check('[GAS-ZERO-DESTRUCT] Zero clear/deleteRow/deleteSheet/setTrashed in GAS', !/\.(clear|clearContent|deleteRow|deleteRows|deleteSheet|setTrashed)\s*\(/.test(gsAll));
check('GAS has pingHealth, verifyTeacherPin, resetAuthLockout, migrateSchema', /pingHealth/.test(gsAll) && /verifyTeacherPin/.test(gsAll) && /resetAuthLockout/.test(gsAll) && /function migrateSchema/.test(gsAll));
check('GAS v2.4.0 has Whitelist, Certificates, Serial Verifier, Inbox & Config', /WHITELIST_ONLY/.test(gsAll) && /upsertCertificateRecord/.test(gsAll) && /verifyCertificateBySerial/.test(gsAll) && /getStudentNotes/.test(gsAll) && /resolveStudentNote/.test(gsAll) && /updateTeacherConfig/.test(gsAll));
check('GAS uses PropertiesService, CacheService, LockService, Asia/Bangkok & ENT-TWP', /PropertiesService/.test(gsAll) && /CacheService/.test(gsAll) && /LockService/.test(gsAll) && /Asia\/Bangkok/.test(gsAll) && /ENT-TWP/.test(gsAll));

// 6. Version & Date Sync ([VERSION-BUMP-SYNC])
const v = verJson.appVersion;
const d = verJson.updatedAt;
const vNum = v.replace(/^v/, '');
check(`Version sync (${v} / ${d}) across config.js, index.html, Code.gs, PROJECT_STATUS.md`,
  configJs.includes(`APP_VERSION = '${v}'`) &&
  configJs.includes(`APP_UPDATED = '${d}'`) &&
  html.includes(`${v} (${d})`) &&
  html.includes(`?v=${vNum}`) &&
  gsCore.includes(`APP_VERSION = "${v}"`) &&
  gsCore.includes(`RELEASE_DATE = "${d}"`) &&
  statusMd.includes(`${v} (${d})`)
);

// 7. Cross-File DOM ID & HTML->JS Handler Contract Check
const idRefs = [...allClient.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
const missingDomIds = [...new Set(idRefs)].filter(id => !html.includes(`id="${id}"`) && !html.includes(`id='${id}'`));
check('Cross-file DOM ID contract (all getElementById exist in index.html)', missingDomIds.length === 0, 'Missing: ' + missingDomIds.join(', '));

const modMap = {
  TWP_APP: fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'),
  TWP_EXERCISE: fs.readFileSync(path.join(root, 'assets/js/exercise.js'), 'utf8'),
  TWP_SUMMARY: fs.readFileSync(path.join(root, 'assets/js/summary.js'), 'utf8'),
  TWP_CERT: fs.readFileSync(path.join(root, 'assets/js/certificate.js'), 'utf8'),
  TWP_INBOX: fs.readFileSync(path.join(root, 'assets/js/inbox.js'), 'utf8'),
  TWP_TEACHER: fs.readFileSync(path.join(root, 'assets/js/teacher.js'), 'utf8'),
  TWP_API: fs.readFileSync(path.join(root, 'assets/js/api.js'), 'utf8')
};
const missingHandlers = [...html.matchAll(/(TWP_(?:APP|EXERCISE|SUMMARY|CERT|INBOX|TEACHER|API))\.([a-zA-Z0-9_]+)\(/g)]
  .filter(([, mod, fn]) => !modMap[mod].includes(fn))
  .map(([, mod, fn]) => `${mod}.${fn}`);
check('m6_units_data.js exports window.M6_UNITS_DATA (global binding guard)', fs.readFileSync(path.join(root, 'm6_units_data.js'), 'utf8').includes('window.M6_UNITS_DATA'));
check('HTML-to-JS handler contract (0 missing functions)', missingHandlers.length === 0, 'Missing: ' + missingHandlers.join(', '));

console.log(`\n=== QA SUMMARY: ${passes} PASS | ${fails} FAIL ===`);
process.exit(fails === 0 ? 0 : 1);
