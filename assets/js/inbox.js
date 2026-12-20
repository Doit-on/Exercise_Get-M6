// =========================================================================
// TWP nex — Get INVOLVED! M.6 Teacher Student-Notes Inbox Module (v2.4.0)
// View student questions, filter Pending/Replied, send coaching replies
// =========================================================================
(function (global) {
  'use strict';

  const C = global.TWP_CONFIG;
  const esc = C.escapeHtml;

  let notesCache = [];
  let activeFilter = 'all';

  async function loadNotes() {
    const token = global.TWP_TEACHER ? global.TWP_TEACHER.getToken() : '';
    const stateBox = document.getElementById('inbox-state-box');
    const listEl = document.getElementById('inbox-notes-list');
    if (listEl) listEl.innerHTML = '';
    if (stateBox) {
      stateBox.classList.remove('hidden');
      stateBox.innerHTML = '<span class="material-symbols-outlined animate-spin text-forest">sync</span><span>กำลังโหลดกล่องข้อความคำถามจากนักเรียน...</span>';
    }

    const res = await global.TWP_API.getStudentNotes(token);
    if (!res || !res.ok) {
      if (stateBox) {
        stateBox.innerHTML = `<span class="text-[#93000A] font-semibold">⚠️ โหลดข้อความไม่สำเร็จ: ${esc((res && res.message) || 'Error')}</span> <button type="button" onclick="TWP_INBOX.loadNotes()" class="ml-2 px-3 py-1 rounded-lg bg-forest text-white text-xs font-bold">ลองใหม่</button>`;
      }
      return;
    }

    notesCache = (res.data && Array.isArray(res.data.notes)) ? res.data.notes : [];
    updateUnreadBadge();
    renderNotes();
  }

  function updateUnreadBadge() {
    const pending = notesCache.filter(n => n.status !== 'ตอบแล้ว').length;
    const badge = document.getElementById('inbox-unread-badge');
    if (badge) {
      badge.textContent = String(pending);
      badge.classList.toggle('hidden', pending === 0);
    }
  }

  function setFilter(filter) {
    activeFilter = filter || 'all';
    ['all', 'pending', 'replied'].forEach(f => {
      const btn = document.getElementById('inbox-filter-' + f);
      if (btn) {
        btn.className = f === activeFilter
          ? 'min-h-[44px] px-4 py-1.5 rounded-xl bg-forest text-white text-xs font-bold'
          : 'min-h-[44px] px-4 py-1.5 rounded-xl btn-secondary text-xs font-semibold';
      }
    });
    renderNotes();
  }

  function renderNotes() {
    const stateBox = document.getElementById('inbox-state-box');
    const listEl = document.getElementById('inbox-notes-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    const filtered = notesCache.filter(n => {
      if (activeFilter === 'pending') return n.status !== 'ตอบแล้ว';
      if (activeFilter === 'replied') return n.status === 'ตอบแล้ว';
      return true;
    });

    if (filtered.length === 0) {
      if (stateBox) {
        stateBox.classList.remove('hidden');
        stateBox.innerHTML = '<span class="material-symbols-outlined text-muted">mark_email_read</span><span>ยังไม่มีข้อความคำถามในหมวดนี้ (Empty State)</span>';
      }
      return;
    }
    if (stateBox) stateBox.classList.add('hidden');

    filtered.forEach(item => {
      const isReplied = item.status === 'ตอบแล้ว';
      const card = document.createElement('article');
      card.className = 'p-4 sm:p-5 rounded-2xl bg-surface-soft border border-outline/50 space-y-3';
      card.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="font-bold text-sm">${esc(item.nameThai)}</span>
            <span class="text-xs text-muted ml-2">ห้อง ${esc(item.room || '-')} • ${esc(item.unit.toUpperCase())} (${item.score}/${item.total})</span>
          </div>
          <span class="px-2.5 py-1 rounded-full text-xs font-bold ${isReplied ? 'bg-[#D7F8E6] text-[#193629]' : 'bg-[#FFEEDB] text-[#442B00]'}">
            ${isReplied ? '✓ ตอบแล้ว' : '⏳ รอคุณครูตอบ'}
          </span>
        </div>
        <div class="p-3.5 rounded-xl bg-card border border-outline/40 text-sm leading-relaxed">
          <div class="text-xs font-bold text-forest mb-1">คำถามจากนักเรียน:</div>
          <div>${esc(item.note)}</div>
        </div>
        <div class="space-y-2">
          <label class="block text-xs font-semibold text-muted" for="reply-input-${item.rowNumber}">คำแนะนำจากคุณครู (นักเรียนจะเห็นเมื่อเข้าสู่ระบบ):</label>
          <div class="flex flex-col sm:flex-row gap-2">
            <input type="text" id="reply-input-${item.rowNumber}" value="${esc(item.teacherReply || '')}" maxlength="500" placeholder="พิมพ์คำแนะนำหรือคำอธิบายเพิ่มเติม..." class="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-outline bg-card text-sm outline-none focus:ring-2 focus:ring-forest">
            <button type="button" data-reply-row="${item.rowNumber}" class="min-h-[44px] px-4 py-2 rounded-xl btn-primary text-xs font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5">
              <span class="material-symbols-outlined text-base">send</span>
              <span>${isReplied ? 'อัปเดตคำตอบ' : 'ส่งคำตอบ & ปิดเคส'}</span>
            </button>
          </div>
        </div>
      `;
      card.querySelector('[data-reply-row]').onclick = () => submitReply(item.rowNumber);
      listEl.appendChild(card);
    });
  }

  async function submitReply(rowNumber) {
    const inp = document.getElementById(`reply-input-${rowNumber}`);
    const reply = (inp ? inp.value : '').trim();
    if (!reply) {
      alert('กรุณาพิมพ์คำแนะนำถึงนักเรียนก่อนกดส่งครับ');
      return;
    }
    const token = global.TWP_TEACHER ? global.TWP_TEACHER.getToken() : '';
    const res = await global.TWP_API.resolveStudentNote(token, rowNumber, reply);
    if (res && res.ok) {
      const target = notesCache.find(n => n.rowNumber === rowNumber);
      if (target) {
        target.status = 'ตอบแล้ว';
        target.teacherReply = reply;
      }
      updateUnreadBadge();
      renderNotes();
      alert('✓ บันทึกคำแนะนำถึงนักเรียนลง Google Sheets เรียบร้อยแล้ว');
    } else {
      alert('⚠️ บันทึกไม่สำเร็จ: ' + ((res && res.message) || 'Unknown error'));
    }
  }

  global.TWP_INBOX = { loadNotes, setFilter };
})(window);
