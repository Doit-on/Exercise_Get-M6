// =========================================================================
// TWP nex — Get INVOLVED! M.6 Cloud API & Offline Queue Module (v2.4.0)
// CORS-Safe GAS Gateway (text/plain;charset=utf-8), Timeout 30s, Idempotent
// =========================================================================
(function (global) {
  'use strict';

  const C = global.TWP_CONFIG;

  function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || C.FETCH_TIMEOUT_MS);
    const merged = Object.assign({}, options || {}, { signal: controller.signal });

    return fetch(url, merged)
      .then(async (res) => {
        clearTimeout(timer);
        const text = await res.text();
        if (text.includes('accounts.google.com') || text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
          return { ok: false, code: 'ERR_GAS_ACCESS_DENIED', message: 'ไม่สามารถเข้าถึง Web App ได้ (กรุณาตรวจสอบสิทธิ์ Deploy เป็น Anyone)' };
        }
        try {
          const parsed = JSON.parse(text);
          if (typeof parsed.ok === 'undefined') parsed.ok = parsed.status === 'success';
          return parsed;
        } catch (parseErr) {
          return { ok: false, code: 'ERR_INVALID_JSON', message: 'รูปแบบข้อมูลตอบกลับจากเซิร์ฟเวอร์ไม่ถูกต้อง' };
        }
      })
      .catch((err) => {
        clearTimeout(timer);
        if (err && err.name === 'AbortError') return { ok: false, code: 'ERR_TIMEOUT', message: 'การเชื่อมต่อใช้เวลานานเกินกำหนด (30 วินาที)' };
        return {
          ok: false,
          code: navigator.onLine ? 'ERR_NETWORK' : 'ERR_OFFLINE',
          message: navigator.onLine ? 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ในขณะนี้' : 'ไม่มีการเชื่อมต่ออินเทอร์เน็ต (บันทึกคิวออฟไลน์แล้ว)'
        };
      });
  }

  function getApi(params) {
    const qs = new URLSearchParams(params || {}).toString();
    return fetchWithTimeout(`${C.getGasUrl()}?${qs}`, { method: 'GET', redirect: 'follow' });
  }

  function postApi(payload) {
    const body = Object.assign({ entityId: C.ENTITY_ID }, payload || {});
    return fetchWithTimeout(C.getGasUrl(), {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
  }

  function getOfflineQueue() {
    try {
      const arr = JSON.parse(localStorage.getItem(C.STORAGE_KEYS.OFFLINE_QUEUE) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (err) {
      console.warn('Offline queue read warning:', err.message);
      return [];
    }
  }

  function saveOfflineQueue(list) {
    localStorage.setItem(C.STORAGE_KEYS.OFFLINE_QUEUE, JSON.stringify(list || []));
    updateOfflineBadge();
  }

  function enqueueOffline(payload) {
    const queue = getOfflineQueue();
    if (!queue.some(item => item.requestId && item.requestId === payload.requestId)) {
      queue.push(payload);
      saveOfflineQueue(queue);
    }
  }

  function updateOfflineBadge() {
    const badge = document.getElementById('offline-queue-badge');
    const countEl = document.getElementById('offline-queue-count');
    const count = getOfflineQueue().length;
    if (countEl) countEl.textContent = String(count);
    if (badge) badge.classList.toggle('hidden', count === 0);
  }

  async function flushOfflineQueue() {
    const queue = getOfflineQueue();
    if (!queue.length || !navigator.onLine) return { flushed: 0, remaining: queue.length };
    const remaining = [];
    let flushed = 0;
    for (const item of queue) {
      const res = await postApi(item);
      if (res && res.ok) flushed++;
      else remaining.push(item);
    }
    saveOfflineQueue(remaining);
    return { flushed, remaining: remaining.length };
  }

  async function submitScore(payload) {
    const fullPayload = Object.assign({ action: 'submitScore', requestId: C.generateRequestId('score'), timestamp: new Date().toISOString() }, payload);
    if (!navigator.onLine) {
      enqueueOffline(fullPayload);
      return { ok: false, queued: true, code: 'ERR_OFFLINE', message: 'ออฟไลน์ — บันทึกลงคิวรอซิงค์อัตโนมัติแล้ว' };
    }
    const res = await postApi(fullPayload);
    if (!res.ok && res.code !== 'ERR_MAX_RETAKES' && res.code !== 'ERR_VALIDATION') {
      enqueueOffline(fullPayload);
      return Object.assign({}, res, { queued: true });
    }
    return res;
  }

  window.addEventListener('online', () => { flushOfflineQueue(); });

  global.TWP_API = {
    pingHealth: () => getApi({ action: 'pingHealth' }),
    verifyEmail: (email) => getApi({ action: 'verifyEmail', email: String(email || '').trim().toLowerCase() }),
    verifyCertificate: (serial) => getApi({ action: 'verifyCertificate', serial: String(serial || '').trim() }),
    registerStudent: (st) => postApi({ action: 'registerStudent', requestId: C.generateRequestId('reg'), studentId: st.id, nameThai: st.nameThai, nameEnglish: st.nameEnglish, school: st.school, grade: 'ม.6', room: st.room, email: st.email }),
    addStudentByTeacher: (token, st) => postApi({ action: 'addStudentByTeacher', token, studentId: st.id, nameThai: st.nameThai, nameEnglish: st.nameEnglish, school: st.school, grade: 'ม.6', room: st.room, email: st.email }),
    logStudentLogin: (st) => postApi({ action: 'loginLog', email: st.email, nameThai: st.nameThai, nameEnglish: st.nameEnglish, school: st.school, status: 'Success', device: (navigator.userAgent || 'Browser').slice(0, 80) }),
    submitScore,
    verifyTeacherPin: (pin) => postApi({ action: 'verifyTeacherPin', pin: String(pin || '').trim() }),
    logoutTeacher: (token) => postApi({ action: 'logout', token }),
    getRoster: (token) => postApi({ action: 'getRoster', token }),
    getStudentNotes: (token) => postApi({ action: 'getStudentNotes', token }),
    resolveStudentNote: (token, rowNumber, teacherReply) => postApi({ action: 'resolveStudentNote', token, rowNumber, teacherReply }),
    updateTeacherConfig: (token, config) => postApi({ action: 'updateTeacherConfig', token, config }),
    getOfflineQueue,
    flushOfflineQueue,
    updateOfflineBadge
  };
})(window);
