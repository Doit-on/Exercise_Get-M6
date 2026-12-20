// =========================================================================
// TWP nex — Get INVOLVED! M.6 Unit Score Summary Modal & Teacher Note (v2.4.1)
// =========================================================================
(function (global) {
  'use strict';

  const C = global.TWP_CONFIG;
  const esc = C.escapeHtml;

  async function syncUnitToCloud(activeUnitId, evalRes, studentNote) {
    const st = global.TWP_APP ? global.TWP_APP.getCurrentStudent() : {};
    const syncBadge = document.getElementById('summary-cloud-status');
    if (syncBadge) {
      syncBadge.innerHTML = '<span class="material-symbols-outlined text-base animate-spin text-forest">sync</span><span>กำลังส่งข้อมูลไปยัง Google Sheets...</span>';
    }

    const res = await global.TWP_API.submitScore({
      studentId: st.id || 'GUEST',
      name: st.nameThai || st.name || 'นักเรียน ม.6',
      nameThai: st.nameThai || st.name || 'นักเรียน ม.6',
      nameEnglish: st.nameEnglish || '',
      email: st.email || 'guest@student.twp',
      school: st.school || '-',
      room: st.room || 'ม.6',
      unit: activeUnitId,
      score: evalRes.totalScore,
      total: evalRes.totalQuestions,
      pct: evalRes.pct,
      studentNote: studentNote || ''
    });

    if (res && res.ok && res.data && st.email) {
      const emailKey = st.email.trim().toLowerCase();
      if (res.data.progress) {
        localStorage.setItem(C.STORAGE_KEYS.PROGRESS_PREFIX + emailKey, JSON.stringify(res.data.progress));
      }
      if (res.data.certificate) {
        localStorage.setItem(C.STORAGE_KEYS.CERT_PREFIX + emailKey, JSON.stringify(res.data.certificate));
      }
      if (global.TWP_APP) global.TWP_APP.refreshAllViews();
    }

    if (syncBadge) {
      if (res && res.ok) {
        const certMsg = res.data && res.data.certificate ? ` • 🎓 บันทึกเกียรติบัตร ${esc(res.data.certificate.serial)} แล้ว!` : '';
        const msg = studentNote
          ? 'ส่งข้อความและคะแนนถึงคุณครูสำเร็จแล้ว'
          : 'บันทึกคะแนนลง TWP_GetInvolved_M6_Database สำเร็จ';
        syncBadge.innerHTML = `<span class="material-symbols-outlined text-base text-emerald-600">check_circle</span><span class="text-emerald-700 dark:text-emerald-300 font-semibold">${msg}${certMsg}</span>`;
      } else {
        const msg = (res && res.message) || 'บันทึกคิวรอซิงค์อัตโนมัติ';
        const code = (res && res.code) || 'QUEUED';
        syncBadge.innerHTML = `<span class="material-symbols-outlined text-base text-amber-600">cloud_off</span><span class="text-amber-700 dark:text-amber-300 font-semibold">${esc(msg)} (${esc(code)})</span>`;
      }
    }
    return res;
  }

  function showUnitSummaryModal(activeUnitId, evalRes) {
    const modal = document.getElementById('unitSummaryModal');
    if (!modal) return;
    const policy = C.getRuntimePolicy();
    const isPassed = evalRes.pct >= Number(policy.passingPct || 60);
    const st = global.TWP_APP ? global.TWP_APP.getCurrentStudent() : {};
    const unitSt = global.TWP_EXERCISE.getStudentUnitStatus()[activeUnitId] || {};

    document.getElementById('summary-unit-title').textContent = evalRes.unit.name;
    document.getElementById('summary-unit-thainame').textContent = evalRes.unit.thaiName;
    document.getElementById('summary-score-text').textContent = `${evalRes.totalScore} / ${evalRes.totalQuestions}`;
    const bestNote = policy.scorePolicy === 'BEST' && unitSt.score > evalRes.totalScore ? ` (คะแนนสูงสุดที่บันทึก: ${unitSt.score}/${unitSt.total})` : '';
    document.getElementById('summary-pct-text').textContent = `คิดเป็นร้อยละ ${evalRes.pct}%${bestNote}`;

    const badge = document.getElementById('summary-status-badge');
    badge.className = isPassed
      ? 'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#D7F8E6] text-[#193629]'
      : 'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#FFEEDB] text-[#442B00]';
    badge.innerHTML = `<span class="material-symbols-outlined text-base">${isPassed ? 'verified' : 'history_edu'}</span><span>${isPassed ? 'ผ่านเกณฑ์การประเมิน (Passed)' : `ยังไม่ถึงเกณฑ์ ${policy.passingPct}% (Needs Review)`}</span>`;

    const infoEl = document.getElementById('summary-student-info');
    if (infoEl) {
      const nameTxt = st.isLoggedIn
        ? `${st.nameThai}${st.nameEnglish ? ' (' + st.nameEnglish + ')' : ''}`
        : 'ผู้เรียนทั่วไป (ยังไม่ได้เข้าสู่ระบบ)';
      infoEl.textContent = `${nameTxt} • ห้อง ${st.room || '-'} • ${st.school || '-'}`;
    }

    const noteEl = document.getElementById('summary-student-note');
    if (noteEl) noteEl.value = '';
    const sendBtn = document.getElementById('btn-send-student-note');
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.innerHTML = '<span class="material-symbols-outlined text-base">send</span><span>ส่งข้อความขอคำแนะนำถึงคุณครู</span>';
    }

    const listEl = document.getElementById('summary-parts-breakdown');
    if (listEl) {
      listEl.innerHTML = '';
      evalRes.partBreakdowns.forEach(p => {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2 p-3 rounded-xl bg-surface-soft border border-outline/40 text-sm';
        row.innerHTML = `<span class="font-medium truncate">${esc(p.title)}</span><span class="font-mono font-bold text-forest shrink-0">${p.score}/${p.total}</span>`;
        listEl.appendChild(row);
      });
    }

    const nextBtn = document.getElementById('btn-summary-next-unit');
    const keys = C.UNIT_META.map(u => u.id);
    const curIdx = keys.indexOf(activeUnitId);
    if (nextBtn) {
      if (curIdx >= 0 && curIdx < keys.length - 1) {
        const nextU = keys[curIdx + 1];
        nextBtn.classList.remove('hidden');
        nextBtn.onclick = () => { closeUnitSummaryModal(); global.TWP_EXERCISE.startUnitExercise(nextU); };
      } else {
        nextBtn.classList.add('hidden');
      }
    }
    modal.classList.remove('hidden');
  }

  function closeUnitSummaryModal() {
    const modal = document.getElementById('unitSummaryModal');
    if (modal) modal.classList.add('hidden');
  }

  async function sendStudentNoteToTeacher() {
    const noteEl = document.getElementById('summary-student-note');
    const note = (noteEl ? noteEl.value : '').trim();
    if (!note) { alert('กรุณาพิมพ์ข้อความหรือคำถามที่ต้องการขอคำแนะนำจากคุณครูก่อนกดส่งครับ'); return; }
    if (/\b\d{13}\b/.test(note.replace(/[-\s]/g, ''))) {
      alert('🛡️ ระบบไม่มีนโยบายขอเลขบัตรประชาชนหรือเลขบัญชีธนาคาร กรุณาลบข้อมูลดังกล่าวออกก่อนส่งครับ');
      return;
    }

    const btn = document.getElementById('btn-send-student-note');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="material-symbols-outlined text-base animate-spin">sync</span><span>กำลังส่งข้อความ...</span>';
    }
    const unitId = global.TWP_EXERCISE.getActiveUnitId();
    const evalRes = global.TWP_EXERCISE.evaluateCurrentUnit(false);
    const res = await syncUnitToCloud(unitId, evalRes, note);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = res && res.ok
        ? '<span class="material-symbols-outlined text-base">check</span><span>ส่งข้อความถึงคุณครูสำเร็จแล้ว ✓</span>'
        : '<span class="material-symbols-outlined text-base">schedule</span><span>บันทึกคิวรอส่งเมื่อออนไลน์ ✓</span>';
    }
  }

  global.TWP_SUMMARY = { syncUnitToCloud, showUnitSummaryModal, closeUnitSummaryModal, sendStudentNoteToTeacher };
})(window);
