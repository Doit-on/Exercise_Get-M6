// =========================================================================
// TWP nex — Get INVOLVED! M.6 Exercise Engine (v2.4.1)
// Dynamic Sections, Part 2 Dropdown + Word Bank Chips, Best/Latest Policy, Max Retakes
// =========================================================================
(function (global) {
  'use strict';

  const C = global.TWP_CONFIG;
  const esc = C.escapeHtml;

  let activeUnitId = 'unit5';
  let activeSectionIdx = 0;
  let userAnswers = {};
  let submittedSections = {};
  let hasUnsavedChanges = false;

  function getActiveUnitId() { return activeUnitId; }
  function hasUnsavedWork() { return hasUnsavedChanges; }

  function getStudentEmailKey() {
    const st = global.TWP_APP ? global.TWP_APP.getCurrentStudent() : null;
    return st && st.isLoggedIn && st.email ? st.email.trim().toLowerCase() : 'guest';
  }

  function getStudentUnitStatus() {
    const units = {};
    C.UNIT_META.forEach(u => { units[u.id] = { done: false, score: 0, total: C.getUnitQuestionCount(u.id), pct: 0, attempts: 0 }; });
    const st = global.TWP_APP ? global.TWP_APP.getCurrentStudent() : null;
    if (!st || !st.isLoggedIn || !st.email) return units;
    try {
      const saved = JSON.parse(localStorage.getItem(C.STORAGE_KEYS.PROGRESS_PREFIX + getStudentEmailKey()) || '{}');
      Object.keys(units).forEach(uId => { if (saved[uId]) units[uId] = Object.assign(units[uId], saved[uId]); });
    } catch (err) {
      console.warn('Progress read warning:', err.message);
    }
    return units;
  }

  function getCompletedUnitsCount() {
    const status = getStudentUnitStatus();
    return C.UNIT_META.filter(u => status[u.id] && status[u.id].done).length;
  }

  function saveProgressToLocalStorage() {
    const st = global.TWP_APP ? global.TWP_APP.getCurrentStudent() : null;
    if (!st || !st.isLoggedIn || !st.email) return;
    localStorage.setItem(C.STORAGE_KEYS.ANSWERS_PREFIX + getStudentEmailKey() + '_' + activeUnitId, JSON.stringify({ answers: userAnswers, submitted: submittedSections }));
  }

  function loadUserAnswersForCurrentUnit() {
    userAnswers = {};
    submittedSections = {};
    hasUnsavedChanges = false;
    const st = global.TWP_APP ? global.TWP_APP.getCurrentStudent() : null;
    if (!st || !st.isLoggedIn || !st.email) return;
    try {
      const saved = JSON.parse(localStorage.getItem(C.STORAGE_KEYS.ANSWERS_PREFIX + getStudentEmailKey() + '_' + activeUnitId) || '{}');
      if (saved.answers) userAnswers = saved.answers;
      if (saved.submitted) submittedSections = saved.submitted;
    } catch (err) {
      console.warn('Answers load warning:', err.message);
    }
  }

  function renderCurriculumGrid() {
    const grid = document.getElementById('units-curriculum-grid');
    if (!grid || !global.M6_UNITS_DATA) return;
    grid.innerHTML = '';

    const unitStatus = getStudentUnitStatus();
    const policy = C.getRuntimePolicy();
    const policyLabel = policy.scorePolicy === 'LATEST' ? 'ล่าสุด' : 'สูงสุด';

    C.UNIT_META.forEach(item => {
      const uData = global.M6_UNITS_DATA[item.id];
      if (!uData) return;
      const status = unitStatus[item.id];
      const totalQ = C.getUnitQuestionCount(item.id);
      const attTxt = status.attempts ? ` • ทำ ${status.attempts} ครั้ง` : '';
      const badgeHtml = status.done
        ? `<span class="px-3 py-1 rounded-full text-xs font-bold bg-[#D7F8E6] text-[#193629] inline-flex items-center gap-1"><span class="material-symbols-outlined text-sm">check_circle</span>${policyLabel} ${status.score}/${totalQ} (${status.pct}%)</span>`
        : '<span class="px-3 py-1 rounded-full text-xs font-semibold bg-[#FFEEDB] text-[#442B00]">รอทำแบบฝึกหัด</span>';

      const card = document.createElement('article');
      card.className = 'card-surface p-6 rounded-3xl flex flex-col justify-between transition hover:-translate-y-0.5';
      card.innerHTML = `
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="w-11 h-11 rounded-2xl ${item.color} flex items-center justify-center"><span class="material-symbols-outlined text-2xl">${item.icon}</span></div>
            ${badgeHtml}
          </div>
          <div>
            <span class="text-xs font-bold uppercase tracking-wider text-forest">${esc(item.tag)}</span>
            <h3 class="text-lg font-bold mt-0.5">${esc(uData.name)}</h3>
            <p class="text-sm text-muted mt-1 leading-relaxed">${esc(uData.thaiName)}</p>
          </div>
          <p class="text-sm text-muted line-clamp-2 leading-relaxed">${esc(uData.description)}</p>
        </div>
        <div class="pt-4 mt-4 border-t border-outline/40 flex items-center justify-between text-sm">
          <span class="font-mono text-xs text-muted">${uData.sections.length} ส่วน • ${totalQ} ข้อ${esc(attTxt)}</span>
          <button type="button" data-start-unit="${esc(item.id)}" class="btn-secondary min-h-[44px] px-4 py-2 rounded-xl font-semibold inline-flex items-center gap-1.5"><span>เข้าสู่บทเรียน</span><span class="material-symbols-outlined text-base">arrow_forward</span></button>
        </div>
      `;
      card.querySelector('[data-start-unit]').onclick = () => startUnitExercise(item.id);
      grid.appendChild(card);
    });
  }

  function startUnitExercise(unitId) {
    if (!global.M6_UNITS_DATA || !global.M6_UNITS_DATA[unitId]) return;
    activeUnitId = unitId;
    activeSectionIdx = 0;
    const sel = document.getElementById('select-unit');
    if (sel) sel.value = unitId;
    loadUserAnswersForCurrentUnit();
    setupSectionNavigation();
    renderCurrentSection();
    if (global.TWP_APP) global.TWP_APP.showView('exercise');
  }

  function changeActiveUnit(unitId) {
    if (hasUnsavedChanges && !confirm('คุณมีคำตอบที่ยังไม่ได้ตรวจในบทเรียนนี้ ต้องการเปลี่ยนบทเรียนหรือไม่?')) {
      const sel = document.getElementById('select-unit');
      if (sel) sel.value = activeUnitId;
      return;
    }
    startUnitExercise(unitId);
  }

  function setupSectionNavigation() {
    const unit = global.M6_UNITS_DATA[activeUnitId];
    const container = document.getElementById('section-nav-pills');
    if (!container || !unit) return;
    container.innerHTML = '';

    unit.sections.forEach((sec, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `sec-btn-${idx}`;
      btn.onclick = () => switchSection(idx);
      const labelPart = sec.title.includes(':') ? sec.title.split(':')[1].trim() : `Part ${idx + 1}`;
      btn.className = idx === activeSectionIdx
        ? 'min-h-[44px] flex-1 md:flex-none whitespace-nowrap px-4 py-2 rounded-xl text-sm font-bold bg-card text-ink shadow-sm transition'
        : 'min-h-[44px] flex-1 md:flex-none whitespace-nowrap px-4 py-2 rounded-xl text-sm font-medium text-muted hover:text-ink transition';
      btn.textContent = `Part ${idx + 1}: ${labelPart}`;
      container.appendChild(btn);
    });

    const badge = document.getElementById('exercise-unit-badge');
    const title = document.getElementById('exercise-unit-title');
    const desc = document.getElementById('exercise-unit-desc');
    if (badge) badge.textContent = `Unit ${activeUnitId.replace('unit', '')}`;
    if (title) title.textContent = unit.name;
    if (desc) desc.textContent = unit.thaiName;
  }

  function switchSection(secIdx) {
    const unit = global.M6_UNITS_DATA[activeUnitId];
    if (!unit || secIdx < 0 || secIdx >= unit.sections.length) return;
    activeSectionIdx = secIdx;
    setupSectionNavigation();
    renderCurrentSection();
  }

  function navigateSection(delta) {
    const unit = global.M6_UNITS_DATA[activeUnitId];
    if (!unit) return;
    const nextIdx = activeSectionIdx + delta;
    if (nextIdx >= 0 && nextIdx < unit.sections.length) switchSection(nextIdx);
  }

  function isAnswerCorrect(section, q, userVal) {
    const clean = String(userVal || '').trim();
    if (!clean) return false;
    if (section.type === 'multiple_choice') return clean === String(q.answer || '').trim();
    const low = clean.toLowerCase();
    return Array.isArray(q.acceptableAnswers) && q.acceptableAnswers.some(a => String(a).trim().toLowerCase() === low);
  }

  function renderCurrentSection() {
    const unit = global.M6_UNITS_DATA[activeUnitId];
    const section = unit && unit.sections[activeSectionIdx];
    const container = document.getElementById('exercise-content-container');
    if (!container || !section) return;
    container.innerHTML = '';

    const isSubmitted = Boolean(submittedSections[`${activeUnitId}_${activeSectionIdx}`]);
    const wrapper = document.createElement('div');
    wrapper.className = 'card-surface p-5 sm:p-8 rounded-3xl space-y-6';

    const header = document.createElement('div');
    header.className = 'border-b border-outline/40 pb-4 flex flex-wrap items-center justify-between gap-2';
    header.innerHTML = `
      <div><span class="text-xs font-bold uppercase tracking-wider text-forest">${esc(section.title)}</span><p class="text-sm text-muted mt-1">${esc(section.description)}</p></div>
      <span class="font-mono text-xs font-semibold px-3 py-1.5 rounded-full bg-surface-soft text-muted">${section.questions.length} ข้อ</span>
    `;
    wrapper.appendChild(header);

    if (Array.isArray(section.wordBank) && section.wordBank.length > 0) {
      const wbBox = document.createElement('div');
      wbBox.className = 'p-4 rounded-2xl bg-surface-soft border border-outline/50 space-y-2.5';
      wbBox.innerHTML = '<div class="text-xs font-bold text-muted flex items-center gap-1.5"><span class="material-symbols-outlined text-base text-forest">touch_app</span><span>Word Bank (แตะคำศัพท์เพื่อเติมลง Dropdown ช่องว่างแรกอัตโนมัติ):</span></div><div class="flex flex-wrap gap-2" id="word-bank-chips"></div>';
      const chips = wbBox.querySelector('#word-bank-chips');
      section.wordBank.forEach(word => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'min-h-[44px] px-3.5 py-2 rounded-xl bg-card border border-outline/70 text-sm font-semibold text-ink hover:border-forest transition';
        pill.textContent = word;
        pill.onclick = () => {
          for (const ctrl of wrapper.querySelectorAll('select, input[type="text"]')) {
            if (!ctrl.value || !ctrl.value.trim()) {
              ctrl.value = word;
              userAnswers[ctrl.id.replace('input-', '')] = word;
              hasUnsavedChanges = true;
              ctrl.dispatchEvent(new Event('change'));
              ctrl.focus();
              break;
            }
          }
        };
        chips.appendChild(pill);
      });
      wrapper.appendChild(wbBox);
    }

    if (section.type === 'multiple_choice') renderMCSection(wrapper, section, isSubmitted);
    else renderDropdownSection(wrapper, section, isSubmitted);
    container.appendChild(wrapper);

    const prevBtn = document.getElementById('btn-prev-section');
    const nextBtn = document.getElementById('btn-next-section');
    if (prevBtn) prevBtn.disabled = activeSectionIdx === 0;
    if (nextBtn) nextBtn.disabled = activeSectionIdx >= unit.sections.length - 1;
  }

  function renderMCSection(wrapper, section, isSubmitted) {
    const list = document.createElement('div');
    list.className = 'space-y-5';
    section.questions.forEach(q => {
      const item = document.createElement('div');
      item.className = 'p-4 sm:p-5 rounded-2xl bg-surface-soft border border-outline/40 space-y-3';
      const answered = Boolean(userAnswers[q.id]);
      item.innerHTML = `
        <div class="text-base font-semibold leading-relaxed">${esc(q.prompt)}</div>
        <div class="space-y-2.5" id="mc-options-${esc(q.id)}"></div>
        <div class="${isSubmitted && answered ? '' : 'hidden'} p-4 rounded-xl bg-[#D7F8E6]/60 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-sm leading-relaxed"><strong class="text-forest dark:text-emerald-300">คำอธิบายจากติวเตอร์:</strong> ${esc(q.explanation)}</div>
        <div class="${isSubmitted && !answered ? '' : 'hidden'} p-3 rounded-xl bg-card border border-outline/50 text-muted text-sm italic">[ข้อนี้ไม่ได้ทำ - ไม่เปิดเฉลยคำตอบตามกฎการสอบ]</div>
      `;
      const optBox = item.querySelector(`#mc-options-${CSS.escape(q.id)}`);
      q.choices.forEach(ch => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isSel = userAnswers[q.id] === ch;
        let cls = 'option-card w-full text-left min-h-[44px] p-3.5 rounded-xl bg-card border border-outline/60 flex items-center justify-between gap-2 text-sm sm:text-base transition';
        let badge = '';
        if (isSel) cls += ' selected';
        if (isSubmitted && isSel) {
          const ok = ch.trim() === q.answer.trim();
          cls += ok ? ' !bg-emerald-50 !border-emerald-500 dark:!bg-emerald-950/60' : ' !bg-red-50 !border-red-400 dark:!bg-red-950/50';
          badge = `<span class="text-xs font-bold shrink-0 ${ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-red-300'}">${ok ? '✓ ถูกต้อง' : '✕ ยังไม่ถูกต้อง'}</span>`;
        }
        btn.className = cls;
        btn.innerHTML = `<span class="font-medium">${esc(ch)}</span>${badge}`;
        btn.onclick = () => {
          userAnswers[q.id] = ch;
          hasUnsavedChanges = true;
          optBox.querySelectorAll('.option-card').forEach(c => c.classList.remove('selected'));
          btn.classList.add('selected');
        };
        optBox.appendChild(btn);
      });
      list.appendChild(item);
    });
    wrapper.appendChild(list);
  }

  function renderDropdownSection(wrapper, section, isSubmitted) {
    const list = document.createElement('div');
    list.className = 'space-y-4';
    const opts = Array.isArray(section.wordBank) ? section.wordBank : [];
    section.questions.forEach(q => {
      const item = document.createElement('div');
      item.className = 'p-4 sm:p-5 rounded-2xl bg-surface-soft border border-outline/40 space-y-3';
      const savedVal = userAnswers[q.id] || '';
      const answered = savedVal.trim() !== '';
      let badge = '';
      let cls = 'min-h-[44px] px-3.5 py-2.5 rounded-xl border border-outline text-sm font-semibold bg-card text-ink focus:ring-2 focus:ring-forest outline-none min-w-[240px] flex-1 max-w-md';
      if (isSubmitted) {
        if (answered) {
          const ok = isAnswerCorrect(section, q, savedVal);
          badge = ok ? '<span class="text-emerald-700 dark:text-emerald-300 font-bold text-sm">✓ คำตอบถูกต้อง</span>' : '<span class="text-red-600 dark:text-red-300 font-bold text-sm">✕ คำตอบยังไม่ถูกต้อง</span>';
          cls += ok ? ' !border-emerald-500 !bg-emerald-50/70 dark:!bg-emerald-950/50' : ' !border-red-400 !bg-red-50/70 dark:!bg-red-950/50';
        } else {
          badge = '<span class="text-muted italic text-sm">[ข้อนี้ไม่ได้ทำ - ไม่เปิดเฉลย]</span>';
        }
      }
      const optsHtml = opts.map(o => `<option value="${esc(o)}" ${savedVal.trim() === o.trim() ? 'selected' : ''}>${esc(o)}</option>`).join('');
      const ctrlHtml = opts.length > 0
        ? `<select id="input-${esc(q.id)}" aria-label="${esc(q.prompt)}" class="${cls} cursor-pointer"><option value="">-- แตะเลือกคำตอบ (Select Answer) --</option>${optsHtml}</select>`
        : `<input type="text" id="input-${esc(q.id)}" value="${esc(savedVal)}" placeholder="พิมพ์คำตอบภาษาอังกฤษ..." class="${cls}">`;
      item.innerHTML = `<div class="text-base font-medium leading-relaxed">${esc(q.prompt)}</div><div class="flex flex-wrap items-center gap-3">${ctrlHtml}${badge}</div><div class="${isSubmitted && answered ? '' : 'hidden'} p-4 rounded-xl bg-[#D7F8E6]/60 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-sm leading-relaxed">${esc(q.explanation)}</div>`;
      const el = item.querySelector(`#input-${CSS.escape(q.id)}`);
      el.onchange = (e) => { userAnswers[q.id] = e.target.value; hasUnsavedChanges = true; };
      if (el.tagName === 'INPUT') el.oninput = (e) => { userAnswers[q.id] = e.target.value; hasUnsavedChanges = true; };
      list.appendChild(item);
    });
    wrapper.appendChild(list);
  }

  function evaluateCurrentUnit(markAttemptedSections) {
    const unit = global.M6_UNITS_DATA[activeUnitId];
    let totalScore = 0, totalQuestions = 0, totalAttempted = 0, allSubmitted = true;
    const partBreakdowns = [];
    unit.sections.forEach((sec, sIdx) => {
      const secKey = `${activeUnitId}_${sIdx}`;
      let secScore = 0, secAttempted = 0;
      sec.questions.forEach(q => {
        totalQuestions++;
        if (userAnswers[q.id] && String(userAnswers[q.id]).trim() !== '') {
          secAttempted++; totalAttempted++;
          if (isAnswerCorrect(sec, q, userAnswers[q.id])) secScore++;
        }
      });
      if (markAttemptedSections && secAttempted > 0) submittedSections[secKey] = true;
      if (!submittedSections[secKey]) allSubmitted = false;
      totalScore += secScore;
      partBreakdowns.push({ title: sec.title, score: secScore, total: sec.questions.length, attempted: secAttempted, submitted: Boolean(submittedSections[secKey]) });
    });
    return { unit, totalScore, totalQuestions, totalAttempted, allSubmitted, pct: totalQuestions > 0 ? Math.round((totalScore / totalQuestions) * 100) : 0, partBreakdowns };
  }

  function canRetakeActiveUnit() {
    const policy = C.getRuntimePolicy();
    if (!policy.maxRetakes || policy.maxRetakes <= 0) return true;
    const st = getStudentUnitStatus()[activeUnitId];
    if (st && Number(st.attempts || 0) >= policy.maxRetakes) {
      alert(`⚠️ คุณทำแบบฝึกหัด ${activeUnitId.toUpperCase()} ครบจำนวนครั้งที่กำหนดแล้ว (${policy.maxRetakes} ครั้ง)`);
      return false;
    }
    return true;
  }

  function persistUnitCompletion(evalRes) {
    const emailKey = getStudentEmailKey();
    const policy = C.getRuntimePolicy();
    const progress = JSON.parse(localStorage.getItem(C.STORAGE_KEYS.PROGRESS_PREFIX + emailKey) || '{}');
    const prev = progress[activeUnitId] || { done: false, score: 0, total: evalRes.totalQuestions, pct: 0, attempts: 0 };
    const nextAttempts = Number(prev.attempts || 0) + 1;
    const useNew = !prev.done || policy.scorePolicy === 'LATEST' || evalRes.totalScore >= Number(prev.score || 0);
    progress[activeUnitId] = useNew
      ? { done: true, score: evalRes.totalScore, total: evalRes.totalQuestions, pct: evalRes.pct, attempts: nextAttempts }
      : { done: true, score: prev.score, total: prev.total, pct: prev.pct, attempts: nextAttempts };
    localStorage.setItem(C.STORAGE_KEYS.PROGRESS_PREFIX + emailKey, JSON.stringify(progress));
    hasUnsavedChanges = false;
    saveProgressToLocalStorage();
    if (global.TWP_APP) global.TWP_APP.refreshAllViews();
  }

  function submitCurrentPart() {
    const section = global.M6_UNITS_DATA[activeUnitId].sections[activeSectionIdx];
    const attempted = section.questions.filter(q => userAnswers[q.id] && String(userAnswers[q.id]).trim() !== '');
    if (attempted.length === 0) { alert('⚠️ กรุณาทำข้อสอบอย่างน้อย 1 ข้อก่อนตรวจคำตอบครับ'); return; }
    if (attempted.length < section.questions.length && !confirm(`คุณทำไปแล้ว ${attempted.length} จาก ${section.questions.length} ข้อ\nต้องการตรวจเฉพาะข้อที่ทำหรือไม่? (ข้อที่เว้นไว้จะไม่เปิดเฉลย)`)) return;
    let partScore = 0;
    attempted.forEach(q => { if (isAnswerCorrect(section, q, userAnswers[q.id])) partScore++; });
    submittedSections[`${activeUnitId}_${activeSectionIdx}`] = true;
    hasUnsavedChanges = false;
    saveProgressToLocalStorage();
    renderCurrentSection();
    const evalRes = evaluateCurrentUnit(false);
    if (evalRes.allSubmitted) {
      if (!canRetakeActiveUnit()) return;
      persistUnitCompletion(evalRes);
      global.TWP_SUMMARY.showUnitSummaryModal(activeUnitId, evalRes);
      global.TWP_SUMMARY.syncUnitToCloud(activeUnitId, evalRes, '');
    } else {
      alert(`ตรวจคำตอบส่วนนี้เรียบร้อยแล้ว!\nคะแนนที่ได้: ${partScore} จาก ${attempted.length} ข้อที่ทำ (ทั้งหมด ${section.questions.length} ข้อ)`);
    }
  }

  function triggerCheckAndSummarizeUnit() {
    const evalRes = evaluateCurrentUnit(true);
    if (evalRes.totalAttempted === 0) { alert('⚠️ กรุณาทำข้อสอบอย่างน้อย 1 ข้อก่อนกดตรวจสอบคะแนนและสรุปครับ'); return; }
    if (!canRetakeActiveUnit()) return;
    persistUnitCompletion(evalRes);
    renderCurrentSection();
    global.TWP_SUMMARY.showUnitSummaryModal(activeUnitId, evalRes);
    global.TWP_SUMMARY.syncUnitToCloud(activeUnitId, evalRes, '');
  }

  global.TWP_EXERCISE = {
    getActiveUnitId, hasUnsavedWork, getStudentUnitStatus, getCompletedUnitsCount,
    loadUserAnswersForCurrentUnit, renderCurriculumGrid, startUnitExercise, changeActiveUnit,
    setupSectionNavigation, switchSection, navigateSection, renderCurrentSection,
    evaluateCurrentUnit, submitCurrentPart, triggerCheckAndSummarizeUnit
  };
})(window);
