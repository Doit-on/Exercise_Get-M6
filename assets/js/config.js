// =========================================================================
// TWP nex — Get INVOLVED! M.6 Configuration & Shared Utilities (SSOT)
// Master Standard v2.2.3 Compliant
// =========================================================================
(function (global) {
  'use strict';

  const APP_VERSION = 'v2.3.0';
  const APP_UPDATED = '2026-12-20';
  const ENTITY_ID = 'ENT-TWP';
  const FETCH_TIMEOUT_MS = 30000;

  const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbwtEmVMFSWmqF3-cIUtuIIa3QvLUNZ9QY28DNsBND8L_7RmrJ1kVic7bfc5tbUnSLoT4g/exec';

  const STORAGE_KEYS = {
    GAS_URL: 'twp_m6_gas_url',
    ACTIVE_STUDENT: 'twp_m6_active_student',
    PROGRESS_PREFIX: 'twp_m6_progress_',
    ANSWERS_PREFIX: 'twp_m6_answers_',
    OFFLINE_QUEUE: 'twp_m6_offline_queue',
    THEME: 'twp_m6_theme'
  };

  const UNIT_META = [
    { id: 'unit5', tag: 'Communication', icon: 'forum', color: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300' },
    { id: 'unit6', tag: 'Challenges', icon: 'landscape', color: 'text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300' },
    { id: 'unit7', tag: 'Digital Detox', icon: 'phonelink_off', color: 'text-teal-700 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-300' },
    { id: 'unit8', tag: 'Social Action', icon: 'volunteer_activism', color: 'text-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-300' }
  ];

  const LOGO_PATH = 'assets/twp-nex-logo.png?v=' + APP_VERSION.replace(/^v/, '');

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseSemver(ver) {
    const clean = String(ver || '').replace(/^v/i, '').split('-')[0];
    const parts = clean.split('.').map(n => parseInt(n, 10) || 0);
    return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
  }

  // Returns 1 if a > b, -1 if a < b, 0 if equal ([SEMVER-COMPARE])
  function compareSemver(remoteVer, localVer) {
    const a = parseSemver(remoteVer);
    const b = parseSemver(localVer);
    for (let i = 0; i < 3; i++) {
      if (a[i] > b[i]) return 1;
      if (a[i] < b[i]) return -1;
    }
    return 0;
  }

  function generateRequestId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return (prefix || 'req') + '_' + Date.now() + '_' + rand;
  }

  function formatThaiDateNow() {
    const months = [
      'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
      'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
    ];
    const now = new Date();
    const d = now.getDate();
    const m = months[now.getMonth()];
    const y = now.getFullYear() + 543;
    return `${d} ${m} ${y}`;
  }

  function buildCertSerial(studentId, email) {
    const seed = String(studentId || '') + '|' + String(email || '').toLowerCase();
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
    }
    const code = String(Math.abs(hash) % 100000).padStart(5, '0');
    const year = new Date().getFullYear();
    return `TWP-M6-CERT-${year}-${code}`;
  }

  function getGasUrl() {
    return (localStorage.getItem(STORAGE_KEYS.GAS_URL) || DEFAULT_GAS_URL).trim();
  }

  function setGasUrl(url) {
    const clean = String(url || '').trim() || DEFAULT_GAS_URL;
    localStorage.setItem(STORAGE_KEYS.GAS_URL, clean);
    return clean;
  }

  function getUnitQuestionCount(unitId) {
    const data = global.M6_UNITS_DATA && global.M6_UNITS_DATA[unitId];
    if (!data || !Array.isArray(data.sections)) return 0;
    return data.sections.reduce((acc, s) => acc + (s.questions ? s.questions.length : 0), 0);
  }

  global.TWP_CONFIG = {
    APP_VERSION,
    APP_UPDATED,
    ENTITY_ID,
    FETCH_TIMEOUT_MS,
    DEFAULT_GAS_URL,
    STORAGE_KEYS,
    UNIT_META,
    LOGO_PATH,
    escapeHtml,
    compareSemver,
    generateRequestId,
    formatThaiDateNow,
    buildCertSerial,
    getGasUrl,
    setGasUrl,
    getUnitQuestionCount
  };
})(window);
