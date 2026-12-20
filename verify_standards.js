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
  if (condition) {
    passes++;
    console.log(`[PASS] ${name}`);
  } else {
    fails++;
    console.error(`[FAIL] ${name}${detail ? ' — ' + detail : ''}`);
  }
}

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gs = fs.readFileSync(path.join(root, 'Code.gs'), 'utf8');
const verJson = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const statusMd = fs.readFileSync(path.join(root, 'PROJECT_STATUS.md'), 'utf8');
const configJs = fs.readFileSync(path.join(root, 'assets/js/config.js'), 'utf8');

const clientJsFiles = [
  'm6_units_data.js',
  'assets/js/config.js',
  'assets/js/api.js',
  'assets/js/summary.js',
  'assets/js/exercise.js',
  'assets/js/certificate.js',
  'assets/js/teacher.js',
  'assets/js/app.js'
];

const budgetFiles = [
  'index.html',
  'Code.gs',
  'assets/css/styles.css',
  'assets/js/config.js',
  'assets/js/api.js',
  'assets/js/summary.js',
  'assets/js/exercise.js',
  'assets/js/certificate.js',
  'assets/js/teacher.js',
  'assets/js/app.js'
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
check('No hardcoded API keys (AIza/AQ.)', !/(AIza[0-9A-Za-z\-_]{20,}|AQ\.[0-9A-Za-z\-_]+)/.test(allClient + gs));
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
check('Zero empty catch blocks', !/catch\s*\([^)]*\)\s*\{\s*\}/.test(allClient + gs));

// 5. GAS Architecture & Zero-Destruction Lock
check('[GAS-ZERO-DESTRUCT] Zero clear/deleteRow/deleteSheet/setTrashed in Code.gs', !/\.(clear|clearContent|deleteRow|deleteRows|deleteSheet|setTrashed)\s*\(/.test(gs));
check('GAS has pingHealth, verifyTeacherPin, resetAuthLockout, migrateSchema', /pingHealth/.test(gs) && /verifyTeacherPin/.test(gs) && /resetAuthLockout/.test(gs) && /function migrateSchema/.test(gs));
check('GAS uses PropertiesService, CacheService, LockService', /PropertiesService/.test(gs) && /CacheService/.test(gs) && /LockService/.test(gs));
check('GAS uses Asia/Bangkok & ENT-TWP & requestId', /Asia\/Bangkok/.test(gs) && /ENT-TWP/.test(gs) && /requestId/.test(gs));

// 6. Version & Date Sync ([VERSION-BUMP-SYNC])
const v = verJson.appVersion;
const d = verJson.updatedAt;
const vNum = v.replace(/^v/, '');
check(`Version sync (${v} / ${d}) across config.js, index.html, Code.gs, PROJECT_STATUS.md`,
  configJs.includes(`APP_VERSION = '${v}'`) &&
  configJs.includes(`APP_UPDATED = '${d}'`) &&
  html.includes(`${v} (${d})`) &&
  html.includes(`?v=${vNum}`) &&
  gs.includes(`APP_VERSION = "${v}"`) &&
  gs.includes(`RELEASE_DATE = "${d}"`) &&
  statusMd.includes(`${v} (${d})`)
);

// 7. Cross-File DOM ID Contract Check
const idRefs = [...allClient.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
const missingDomIds = [...new Set(idRefs)].filter(id => !html.includes(`id="${id}"`) && !html.includes(`id='${id}'`));
check('Cross-file DOM ID contract (all getElementById exist in index.html)', missingDomIds.length === 0, 'Missing: ' + missingDomIds.join(', '));

console.log(`\n=== QA SUMMARY: ${passes} PASS | ${fails} FAIL ===`);
process.exit(fails === 0 ? 0 : 1);
