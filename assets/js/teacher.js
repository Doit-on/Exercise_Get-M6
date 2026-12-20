// =========================================================================
// TWP nex — Get INVOLVED! M.6 Teacher Portal Module
// Server-Side Passcode Auth, Live Roster (In-Memory Only), 3 UI States, CSV BOM
// =========================================================================
(function (global) {
  'use strict';

  const C = global.TWP_CONFIG;
  const esc = C.escapeHtml;

  let teacherSessionToken = null;
  let teacherRoster = []; // In-memory only (PDPA: never cache full roster in localStorage)

  function isAuthenticated() {
    return Boolean(teacherSessionToken);
  }

  function requestTeacherAccess() {
    if (teacherSessionToken) {
      global.TWP_APP.showView('teacher');
      return;
    }
    const modal = document.getElementById('teacherAuthModal');
    const errEl = document.getElementById('teacher-pin-error');
    const inp = document.getElementById('teacher-pin-input');
    if (errEl) { errEl.classList.add('hidden'); errEl.textContent = ''; }
    if (inp) inp.value = '';
    if (modal) modal.classList.remove('hidden');
    if (inp) setTimeout(() => inp.focus(), 80);
  }

  function closeTeacherAuthModal() {
    const modal = document.getElementById('teacherAuthModal');
    if (modal) modal.classList.add('hidden');
  }

  async function verifyTeacherPin() {
    const inp = document.getElementById('teacher-pin-input');
    const errEl = document.getElementById('teacher-pin-error');
    const btn = document.getElementById('btn-teacher-login-submit');
    const pin = (inp ? inp.value : '').trim();

    if (!pin) {
      if (errEl) { errEl.textContent = 'กรุณาระบุรหัสผ่านคุณครู'; errEl.classList.remove('hidden'); }
      return;
    }
    if (btn) btn.disabled = true;
    if (errEl) errEl.classList.add('hidden');

    const res = await global.TWP_API.verifyTeacherPin(pin);
    if (btn) btn.disabled = false;

    if (res && res.ok && res.data && res.data.token) {
      teacherSessionToken = res.data.token;
      closeTeacherAuthModal();
      global.TWP_APP.showView('teacher');
    } else if (errEl) {
      const msg = (res && res.message) ? `${res.message} (${res.code || 'ERR'})` : 'ไม่สามารถยืนยันตัวตนได้ กรุณาตรวจสอบการ Deploy GAS';
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    }
  }

  async function lockTeacherDashboard() {
    if (teacherSessionToken) await global.TWP_API.logoutTeacher(teacherSessionToken);
    teacherSessionToken = null;
    teacherRoster = [];
    global.TWP_APP.showView('curriculum');
  }

  async function loadTeacherRoster() {
    const stateBox = document.getElementById('teacher-roster-state');
    const tbody = document.getElementById('student-roster-tbody');
    if (tbody) tbody.innerHTML = '';
    if (stateBox) {
      stateBox.classList.remove('hidden');
      stateBox.innerHTML = '<span class="material-symbols-outlined animate-spin text-forest">sync</span><span>กำลังโหลดข้อมูลนักเรียนจาก Google Sheets...</span>';
    }

    const res = await global.TWP_API.getRoster(teacherSessionToken);
    if (!res || !res.ok) {
      if (res && res.code === 'ERR_UNAUTHORIZED') {
        teacherSessionToken = null;
        requestTeacherAccess();
        return;
      }
      if (stateBox) {
        stateBox.innerHTML = `<span class="text-[#93000A] font-semibold">⚠️ โหลดข้อมูลไม่สำเร็จ: ${esc((res && res.message) || 'Network Error')}</span> <button type="button" onclick="TWP_TEACHER.loadTeacherRoster()" class="ml-2 px-3 py-1 rounded-lg bg-forest text-white text-xs font-bold">ลองใหม่</button>`;
      }
      return;
    }

    teacherRoster = (res.data && Array.isArray(res.data.students)) ? res.data.students : [];
    renderScoresTable();
  }

  function renderScoresTable() {
    const tbody = document.getElementById('student-roster-tbody');
    const stateBox = document.getElementById('teacher-roster-state');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (teacherRoster.length === 0) {
      if (stateBox) {
        stateBox.classList.remove('hidden');
        stateBox.innerHTML = '<span class="material-symbols-outlined text-muted">inbox</span><span>ยังไม่มีรายชื่อนักเรียนในฐานข้อมูล (Empty State) — เมื่อนักเรียนเข้าสู่ระบบ รายชื่อจะปรากฏที่นี่</span>';
      }
      updateMetrics(0, 0, 0);
      return;
    }
    if (stateBox) stateBox.classList.add('hidden');

    let certifiedCount = 0;
    let totalPctSum = 0;

    teacherRoster.forEach(s => {
      const prog = s.progress || {};
      let completedCount = 0;
      let sumPct = 0;
      C.UNIT_META.forEach(u => {
        if (prog[u.id] && prog[u.id].done) { completedCount++; sumPct += Number(prog[u.id].pct || 0); }
      });
      const avg = Math.round(sumPct / 4);
      if (completedCount === 4) certifiedCount++;
      totalPctSum += avg;

      const cell = (uId) => prog[uId] && prog[uId].done
        ? `<span class="font-mono text-emerald-700 dark:text-emerald-300 font-bold">${prog[uId].score}/${prog[uId].total}</span>`
        : '<span class="text-muted">-</span>';

      const tr = document.createElement('tr');
      tr.className = 'hover:bg-surface-soft/70';
      tr.innerHTML = `
        <td class="px-4 py-3 font-mono font-semibold text-forest">${esc(s.id)}</td>
        <td class="px-4 py-3">
          <div class="font-semibold">${esc(s.nameThai || s.name)}</div>
          ${s.nameEnglish ? `<div class="text-xs text-forest">${esc(s.nameEnglish)}</div>` : ''}
          <div class="text-xs text-muted">${esc(s.email)}</div>
        </td>
        <td class="px-4 py-3 text-muted">${esc(s.room || '-')}</td>
        <td class="px-4 py-3">${cell('unit5')}</td>
        <td class="px-4 py-3">${cell('unit6')}</td>
        <td class="px-4 py-3">${cell('unit7')}</td>
        <td class="px-4 py-3">${cell('unit8')}</td>
        <td class="px-4 py-3 font-mono font-semibold">${avg}%</td>
        <td class="px-4 py-3 text-center">
          ${completedCount === 4
            ? '<span class="px-2.5 py-1 rounded-full bg-[#D7F8E6] text-[#193629] font-bold text-xs">อนุมัติ 100%</span>'
            : `<span class="px-2.5 py-1 rounded-full bg-[#FFEEDB] text-[#442B00] font-semibold text-xs">${completedCount}/4 บท</span>`}
        </td>
      `;
      tbody.appendChild(tr);
    });

    updateMetrics(teacherRoster.length, certifiedCount, Math.round(totalPctSum / teacherRoster.length));
  }

  function updateMetrics(total, certified, avg) {
    const mTotal = document.getElementById('metric-total-students');
    const mCert = document.getElementById('metric-certified-students');
    const mAvg = document.getElementById('metric-avg-score');
    if (mTotal) mTotal.textContent = total.toLocaleString('en-US');
    if (mCert) mCert.textContent = certified.toLocaleString('en-US');
    if (mAvg) mAvg.textContent = `${avg}%`;
  }

  function filterRosterTable() {
    const q = (document.getElementById('roster-search-input').value || '').trim().toLowerCase();
    document.querySelectorAll('#student-roster-tbody tr').forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  }

  function triggerDownload(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function downloadRosterTemplate() {
    const csv = '\uFEFFStudent ID,ชื่อ-นามสกุล (ไทย),Full Name (English),โรงเรียน,ระดับชั้น,ห้อง,อีเมล (Email)\n';
    triggerDownload(csv, 'template_students_m6.csv', 'text/csv;charset=utf-8;');
  }

  function exportAllScoresCSV() {
    if (!teacherRoster.length) {
      alert('ยังไม่มีข้อมูลสำหรับส่งออกครับ');
      return;
    }
    let csv = '\uFEFFStudent ID,ชื่อ-นามสกุล (ไทย),Full Name (English),ห้อง,อีเมล,Unit 5,Unit 6,Unit 7,Unit 8,คะแนนเฉลี่ย,สถานะเกียรติบัตร\n';
    teacherRoster.forEach(s => {
      const p = s.progress || {};
      const fmt = (u) => p[u] && p[u].done ? `${p[u].score}/${p[u].total}` : '-';
      const doneCount = C.UNIT_META.filter(u => p[u.id] && p[u.id].done).length;
      const avg = Math.round(C.UNIT_META.reduce((acc, u) => acc + (p[u.id] && p[u.id].done ? Number(p[u.id].pct || 0) : 0), 0) / 4);
      const q = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
      csv += [q(s.id), q(s.nameThai), q(s.nameEnglish), q(s.room), q(s.email), q(fmt('unit5')), q(fmt('unit6')), q(fmt('unit7')), q(fmt('unit8')), q(avg + '%'), q(doneCount === 4 ? 'Approved 100%' : `${doneCount}/4`)].join(',') + '\n';
    });
    triggerDownload(csv, `TWP_nex_M6_Scores_${C.APP_UPDATED}.csv`, 'text/csv;charset=utf-8;');
  }

  function openConfigModal() {
    const inp = document.getElementById('gas-url-input');
    if (inp) inp.value = C.getGasUrl();
    document.getElementById('config-modal').classList.remove('hidden');
  }

  function toggleConfigModal() {
    document.getElementById('config-modal').classList.toggle('hidden');
  }

  function saveGASUrl() {
    const val = (document.getElementById('gas-url-input').value || '').trim();
    C.setGasUrl(val);
    toggleConfigModal();
    global.TWP_APP.runStartupHealthCheck();
    alert('บันทึก Web App URL เรียบร้อยแล้ว');
  }

  global.TWP_TEACHER = {
    isAuthenticated,
    requestTeacherAccess,
    closeTeacherAuthModal,
    verifyTeacherPin,
    lockTeacherDashboard,
    loadTeacherRoster,
    filterRosterTable,
    downloadRosterTemplate,
    exportAllScoresCSV,
    openConfigModal,
    toggleConfigModal,
    saveGASUrl
  };
})(window);
