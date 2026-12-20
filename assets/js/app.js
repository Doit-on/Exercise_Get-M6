// =========================================================================
// TWP nex — Get INVOLVED! M.6 Main Application Controller (v2.4.0)
// Routing, Health Self-Check, Policy Sync, Whitelist/Open Email Auth, Teacher Replies & PDPA
// =========================================================================
(function (global) {
  'use strict';

  const C = global.TWP_CONFIG;
  const esc = C.escapeHtml;

  let currentStudent = loadActiveStudent();
  let lastVerifiedEmail = '';
  let lastEmailFoundOnSheet = false;

  function loadActiveStudent() {
    try {
      const saved = JSON.parse(localStorage.getItem(C.STORAGE_KEYS.ACTIVE_STUDENT) || 'null');
      if (saved && saved.email) return saved;
    } catch (err) {
      console.warn('Student session parse warning:', err.message);
    }
    return { id: '', name: '', nameThai: '', nameEnglish: '', school: '', room: 'ม.6', email: '', isLoggedIn: false };
  }

  function getCurrentStudent() { return currentStudent; }

  function initTheme() {
    if (localStorage.getItem(C.STORAGE_KEYS.THEME) === 'dark') document.documentElement.classList.add('dark');
    updateThemeIcon();
  }

  function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem(C.STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
    updateThemeIcon();
  }

  function updateThemeIcon() {
    const icon = document.getElementById('theme-toggle-icon');
    if (icon) icon.textContent = document.documentElement.classList.contains('dark') ? 'light_mode' : 'dark_mode';
  }

  function closeAllModals() {
    ['authModal', 'teacherAuthModal', 'config-modal', 'unitSummaryModal', 'pdpaModal', 'student-dropdown-menu'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
  }

  async function runStartupHealthCheck() {
    const pill = document.getElementById('health-status-pill');
    if (pill) {
      pill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFEEDB] text-[#442B00]';
      pill.textContent = '⏳ กำลังตรวจระบบ...';
    }

    const res = await global.TWP_API.pingHealth();
    if (res && res.ok && res.data && res.data.policy) {
      C.setRuntimePolicy(res.data.policy);
      updateAuthPolicyHint();
    }

    if (pill) {
      if (res && res.ok) {
        const ready = !res.data || res.data.sheetReady !== false;
        pill.className = ready
          ? 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#D7F8E6] text-[#193629]'
          : 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFEEDB] text-[#442B00]';
        pill.textContent = ready ? '🟢 พร้อมทำงาน' : '🟡 รอตั้งค่าชีต';
      } else {
        pill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFDAD6] text-[#93000A]';
        pill.textContent = `🔴 ออฟไลน์ (${res && res.code ? res.code : 'ERR'})`;
      }
    }

    const remoteVer = res && res.meta && res.meta.appVersion;
    if (remoteVer && C.compareSemver(remoteVer, C.APP_VERSION) > 0) {
      const banner = document.getElementById('version-update-banner');
      const label = document.getElementById('version-update-label');
      if (label) label.textContent = `พบเวอร์ชันใหม่ ${remoteVer} (ปัจจุบัน ${C.APP_VERSION})`;
      if (banner) banner.classList.remove('hidden');
    }

    global.TWP_API.updateOfflineBadge();
    if (navigator.onLine) global.TWP_API.flushOfflineQueue();
  }

  function updateAuthPolicyHint() {
    const el = document.getElementById('auth-mode-hint');
    if (!el) return;
    const isWl = C.getRuntimePolicy().authMode === 'WHITELIST_ONLY';
    el.textContent = isWl
      ? '🔒 โหมดคัดกรองเฉพาะผู้สมัคร: ต้องใช้อีเมลที่ลงทะเบียนไว้ใน Google Sheet (Students_DB) เท่านั้น'
      : '🔓 โหมดเปิดลงทะเบียน: หากไม่พบอีเมลในระบบ สามารถกรอกชื่อไทย–อังกฤษเพื่อสมัครเข้าเรียนได้ทันที';
  }

  function showView(viewName) {
    if (viewName === 'teacher' && !global.TWP_TEACHER.isAuthenticated()) {
      global.TWP_TEACHER.requestTeacherAccess();
      return;
    }
    ['curriculum', 'exercise', 'certificate', 'teacher'].forEach(v => {
      const el = document.getElementById('view-' + v);
      const navBtn = document.getElementById('nav-btn-' + v);
      const mobBtn = document.getElementById('mobile-nav-' + v);
      if (el) el.classList.toggle('hidden', v !== viewName);
      if (navBtn) {
        navBtn.className = v === viewName
          ? 'min-h-[44px] px-4 py-2 text-sm font-bold rounded-full bg-forest text-white shadow-sm inline-flex items-center gap-1.5 transition'
          : 'min-h-[44px] px-4 py-2 text-sm font-medium rounded-full text-muted hover:text-ink inline-flex items-center gap-1.5 transition';
      }
      if (mobBtn) {
        mobBtn.className = v === viewName
          ? 'flex-1 min-h-[44px] flex flex-col items-center justify-center py-1 rounded-xl text-forest font-bold'
          : 'flex-1 min-h-[44px] flex flex-col items-center justify-center py-1 rounded-xl text-muted font-medium';
      }
    });

    if (viewName === 'certificate') {
      global.TWP_CERT.updateCertificateStatus();
      global.TWP_CERT.drawCertificateCanvas();
    }
    if (viewName === 'teacher') global.TWP_TEACHER.loadTeacherRoster();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderTeacherRepliesBanner() {
    const box = document.getElementById('student-teacher-replies-box');
    const list = document.getElementById('student-teacher-replies-list');
    if (!box || !list) return;
    if (!currentStudent || !currentStudent.isLoggedIn || !currentStudent.email) { box.classList.add('hidden'); return; }
    let replies = [];
    try { replies = JSON.parse(localStorage.getItem(C.STORAGE_KEYS.REPLIES_PREFIX + currentStudent.email.toLowerCase()) || '[]'); }
    catch (err) { console.warn('Replies parse warning:', err.message); }
    if (!replies.length) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    list.innerHTML = replies.slice(-3).reverse().map(r => `
      <div class="p-3 rounded-xl bg-card border border-outline/40 text-sm space-y-1">
        <div class="text-xs font-bold text-forest">${esc(String(r.unit || '').toUpperCase())} • คำถาม: ${esc(r.note)}</div>
        <div>💬 <strong>คุณครูตอบ:</strong> ${esc(r.reply)}</div>
      </div>
    `).join('');
  }

  function updateStudentHeaderUI() {
    const isLogged = Boolean(currentStudent && currentStudent.isLoggedIn && currentStudent.email);
    const avatar = document.getElementById('student-avatar-indicator');
    const nameEl = document.getElementById('header-student-name');
    const metaEl = document.getElementById('header-student-meta');
    const dropTitle = document.getElementById('dropdown-user-title');
    const dropEmail = document.getElementById('dropdown-user-email');
    const displayName = currentStudent.nameThai || currentStudent.name || '';

    if (isLogged) {
      if (avatar) avatar.textContent = displayName.charAt(0) || '✓';
      if (nameEl) nameEl.textContent = displayName;
      if (metaEl) metaEl.textContent = `${currentStudent.room || 'ม.6'} • ${currentStudent.id || 'M.6'}`;
      if (dropTitle) dropTitle.textContent = displayName;
      if (dropEmail) dropEmail.textContent = currentStudent.email;
    } else {
      if (avatar) avatar.textContent = '?';
      if (nameEl) nameEl.textContent = 'เข้าสู่ระบบนักเรียน';
      if (metaEl) metaEl.textContent = 'ยืนยันตัวตนด้วย Email';
      if (dropTitle) dropTitle.textContent = 'ยังไม่ได้เข้าสู่ระบบ';
      if (dropEmail) dropEmail.textContent = 'กรุณายืนยันตัวตนด้วย Email';
    }

    const completed = isLogged ? global.TWP_EXERCISE.getCompletedUnitsCount() : 0;
    const pct = Math.round((completed / 4) * 100);
    const navPct = document.getElementById('nav-cert-pct');
    const mobPct = document.getElementById('mobile-nav-cert-pct');
    const bar = document.getElementById('curriculum-progress-bar');
    const barText = document.getElementById('curriculum-progress-text');

    if (navPct) navPct.textContent = `${pct}%`;
    if (mobPct) mobPct.textContent = `${pct}%`;
    if (bar) bar.style.width = `${pct}%`;
    if (barText) barText.textContent = `สำเร็จ ${completed} จาก 4 บทเรียน (${pct}%)`;
    renderTeacherRepliesBanner();
  }

  function refreshAllViews() {
    updateStudentHeaderUI();
    global.TWP_EXERCISE.renderCurriculumGrid();
    global.TWP_CERT.updateCertificateStatus();
    global.TWP_CERT.drawCertificateCanvas();
  }

  function toggleStudentDropdown(ev) {
    if (ev) ev.stopPropagation();
    const dd = document.getElementById('student-dropdown-menu');
    if (dd) dd.classList.toggle('hidden');
  }

  function toggleAuthModal() {
    const modal = document.getElementById('authModal');
    if (!modal) return;
    const opening = modal.classList.contains('hidden');
    modal.classList.toggle('hidden');
    if (opening) {
      updateAuthPolicyHint();
      document.getElementById('modal-input-email').value = currentStudent.email || '';
      document.getElementById('modal-input-name').value = currentStudent.nameThai || '';
      document.getElementById('modal-input-name-english').value = currentStudent.nameEnglish || '';
      document.getElementById('modal-input-id').value = currentStudent.id || '';
      document.getElementById('modal-input-room').value = currentStudent.room || 'ม.6/1';
      document.getElementById('modal-input-school').value = currentStudent.school || '';
      const consent = document.getElementById('pdpa-consent-checkbox');
      if (consent) consent.checked = Boolean(currentStudent.isLoggedIn);
      const stEl = document.getElementById('email-verify-status');
      if (stEl) stEl.textContent = '';
    }
  }

  async function verifyStudentEmail() {
    const email = (document.getElementById('modal-input-email').value || '').trim().toLowerCase();
    const statusEl = document.getElementById('email-verify-status');
    const btn = document.getElementById('btn-modal-verify');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (statusEl) statusEl.innerHTML = '<span class="text-[#93000A] font-semibold">⚠️ กรุณาระบุอีเมลให้ถูกต้อง</span>';
      return false;
    }
    if (btn) btn.disabled = true;
    if (statusEl) statusEl.innerHTML = '<span class="text-forest font-semibold">⏳ กำลังตรวจสอบอีเมลจาก Google Sheets...</span>';

    const res = await global.TWP_API.verifyEmail(email);
    if (btn) btn.disabled = false;
    lastVerifiedEmail = email;
    lastEmailFoundOnSheet = Boolean(res && res.ok && res.data && res.data.found);
    if (res && res.data && res.data.authMode) C.setRuntimePolicy({ authMode: res.data.authMode });
    updateAuthPolicyHint();

    if (lastEmailFoundOnSheet && res.data.student) {
      const st = res.data.student;
      document.getElementById('modal-input-name').value = st.nameThai || '';
      document.getElementById('modal-input-name-english').value = st.nameEnglish || '';
      document.getElementById('modal-input-id').value = st.id || '';
      document.getElementById('modal-input-school').value = st.school || '';
      document.getElementById('modal-input-room').value = st.room || 'ม.6/1';
      if (res.data.progress) localStorage.setItem(C.STORAGE_KEYS.PROGRESS_PREFIX + email, JSON.stringify(res.data.progress));
      if (res.data.replies) localStorage.setItem(C.STORAGE_KEYS.REPLIES_PREFIX + email, JSON.stringify(res.data.replies));
      if (res.data.certificate) localStorage.setItem(C.STORAGE_KEYS.CERT_PREFIX + email, JSON.stringify(res.data.certificate));
      if (statusEl) statusEl.innerHTML = '<span class="text-emerald-700 font-semibold">✓ ยืนยันตัวตนสำเร็จ! พบรายชื่อใน Google Sheets แล้ว กรุณาตรวจชื่อไทย–อังกฤษและกดยืนยัน</span>';
      return true;
    }
    if (res && res.ok) {
      const isWl = C.getRuntimePolicy().authMode === 'WHITELIST_ONLY';
      if (statusEl) {
        statusEl.innerHTML = isWl
          ? '<span class="text-[#93000A] font-semibold">✕ ไม่พบอีเมลนี้ในรายชื่อผู้สมัคร ม.6 กรุณาตรวจสอบการสะกดหรือติดต่อคุณครูผู้สอน</span>'
          : '<span class="text-amber-700 font-semibold">ℹ️ ยังไม่พบอีเมลในระบบเดิม กรุณากรอกชื่อไทย–อังกฤษเพื่อลงทะเบียนใหม่</span>';
      }
      return !isWl;
    }
    if (statusEl) statusEl.innerHTML = `<span class="text-[#93000A] font-semibold">⚠️ ${esc((res && res.message) || 'ตรวจสอบไม่สำเร็จ')} (${esc((res && res.code) || 'ERR')})</span>`;
    return false;
  }

  async function saveStudentAuth() {
    const email = (document.getElementById('modal-input-email').value || '').trim().toLowerCase();
    const nameThai = (document.getElementById('modal-input-name').value || '').trim();
    const nameEnglish = (document.getElementById('modal-input-name-english').value || '').trim();
    const id = (document.getElementById('modal-input-id').value || '').trim();
    const room = (document.getElementById('modal-input-room').value || '').trim();
    const school = (document.getElementById('modal-input-school').value || '').trim();
    const consent = document.getElementById('pdpa-consent-checkbox');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { alert('⚠️ กรุณาระบุอีเมลที่ถูกต้องสำหรับการยืนยันตัวตนครับ'); return; }
    if (lastVerifiedEmail !== email) {
      const allowed = await verifyStudentEmail();
      if (!allowed) return;
    } else if (C.getRuntimePolicy().authMode === 'WHITELIST_ONLY' && !lastEmailFoundOnSheet) {
      alert('⚠️ ระบบเปิดโหมดเฉพาะผู้สมัครใน Google Sheet เท่านั้น ไม่พบอีเมลนี้ในรายชื่อ กรุณาติดต่อคุณครูผู้สอนครับ');
      return;
    }

    if (!nameThai || !nameEnglish) { alert('⚠️ กรุณาระบุชื่อ-นามสกุลจริงทั้งภาษาไทยและภาษาอังกฤษสำหรับออกเกียรติบัตรครับ'); return; }
    if (consent && !consent.checked) { alert('⚠️ กรุณาติ๊กยินยอมตามนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) ก่อนเข้าสู่ระบบครับ'); return; }
    if (/\b\d{13}\b/.test((id + nameThai + nameEnglish).replace(/[-\s]/g, ''))) {
      alert('🛡️ ระบบไม่มีนโยบายขอเลขบัตรประชาชนหรือเลขบัญชีธนาคาร กรุณาใช้รหัสนักเรียนปกติครับ');
      return;
    }

    const candidate = { id: id || `STD-M6-${Math.floor(100 + Math.random() * 900)}`, name: nameThai, nameThai, nameEnglish, school: school || '-', room: room || 'ม.6', email, isLoggedIn: true };
    const regRes = await global.TWP_API.registerStudent(candidate);
    if (regRes && !regRes.ok && regRes.code === 'ERR_NOT_WHITELISTED') {
      alert('⚠️ ' + regRes.message);
      return;
    }

    currentStudent = candidate;
    localStorage.setItem(C.STORAGE_KEYS.ACTIVE_STUDENT, JSON.stringify(currentStudent));
    global.TWP_API.logStudentLogin(currentStudent);

    toggleAuthModal();
    global.TWP_EXERCISE.loadUserAnswersForCurrentUnit();
    refreshAllViews();
    alert(`🎉 ยินดีต้อนรับ ${currentStudent.nameThai} (${currentStudent.nameEnglish}) เข้าสู่ระบบ Get INVOLVED! ม.6`);
  }

  function performLogout() {
    if (global.TWP_EXERCISE.hasUnsavedWork() && !confirm('คุณมีคำตอบที่ยังไม่ได้ตรวจ ต้องการออกจากระบบโดยไม่บันทึกหรือไม่?')) return;
    currentStudent = { id: '', name: '', nameThai: '', nameEnglish: '', school: '', room: 'ม.6', email: '', isLoggedIn: false };
    lastVerifiedEmail = '';
    lastEmailFoundOnSheet = false;
    localStorage.removeItem(C.STORAGE_KEYS.ACTIVE_STUDENT);
    closeAllModals();
    global.TWP_EXERCISE.loadUserAnswersForCurrentUnit();
    refreshAllViews();
    showView('curriculum');
  }

  function togglePdpaModal() { const m = document.getElementById('pdpaModal'); if (m) m.classList.toggle('hidden'); }

  window.addEventListener('DOMContentLoaded', () => {
    initTheme();
    const verEl = document.getElementById('app-version-badge');
    if (verEl) verEl.textContent = `${C.APP_VERSION} (${C.APP_UPDATED})`;

    global.TWP_EXERCISE.loadUserAnswersForCurrentUnit();
    global.TWP_EXERCISE.setupSectionNavigation();
    global.TWP_EXERCISE.renderCurrentSection();
    refreshAllViews();
    runStartupHealthCheck();

    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllModals(); });
    document.addEventListener('click', (e) => {
      const dd = document.getElementById('student-dropdown-menu');
      const btn = document.getElementById('student-chip-btn');
      if (dd && !dd.classList.contains('hidden') && btn && !btn.contains(e.target) && !dd.contains(e.target)) dd.classList.add('hidden');
    });
    window.addEventListener('beforeunload', (e) => { if (global.TWP_EXERCISE.hasUnsavedWork()) { e.preventDefault(); e.returnValue = ''; } });
  });

  global.TWP_APP = {
    getCurrentStudent, toggleTheme, showView, refreshAllViews, toggleStudentDropdown,
    toggleAuthModal, verifyStudentEmail, saveStudentAuth, performLogout, togglePdpaModal, runStartupHealthCheck
  };
})(window);
