// =========================================================================
// TWP nex — Get INVOLVED! M.6 High-DPI E-Certificate Engine (v2.4.1)
// Proportional TWP nex Logo, Unicode Grapheme Clusters, Optional Real Signature Image,
// Official Certificates Registry Serial & Public Serial Verifier
// =========================================================================
(function (global) {
  'use strict';

  const C = global.TWP_CONFIG;
  const esc = C.escapeHtml;

  const twpLogoImg = new Image();
  twpLogoImg.src = C.LOGO_PATH;

  let sigImg = null;
  let lastSigUrl = '';

  function ensureSignatureImage() {
    const url = C.getRuntimePolicy().certSigUrl;
    if (!url || !/^https:\/\//i.test(url)) { sigImg = null; lastSigUrl = ''; return; }
    if (url === lastSigUrl && sigImg) return;
    lastSigUrl = url;
    sigImg = new Image();
    sigImg.crossOrigin = 'anonymous';
    sigImg.onload = () => drawCertificateCanvas();
    sigImg.src = url;
  }

  function getStoredCert(email) {
    if (!email) return null;
    try { return JSON.parse(localStorage.getItem(C.STORAGE_KEYS.CERT_PREFIX + email.trim().toLowerCase()) || 'null'); }
    catch (err) { console.warn('Cert cache read warning:', err.message); return null; }
  }

  function getProgressiveRevealedName(fullName, completedUnitsCount, totalUnits) {
    const maxUnits = totalUnits || 4;
    const st = global.TWP_APP ? global.TWP_APP.getCurrentStudent() : null;
    if (!fullName || !fullName.trim() || !st || !st.isLoggedIn) {
      return { revealed: '', masked: '● ● ● ● ● ● ● ●', full: '', pct: 0, completedCount: 0, isComplete: false };
    }
    const cleanName = fullName.trim();
    const clusters = cleanName.match(/\P{M}\p{M}*/gu) || Array.from(cleanName);
    const total = clusters.length;
    const ratio = Math.min(Math.max(completedUnitsCount / maxUnits, 0), 1);
    const pct = Math.round(ratio * 100);
    if (ratio >= 1) return { revealed: cleanName, masked: '', full: cleanName, pct: 100, completedCount: completedUnitsCount, isComplete: true };
    if (ratio === 0) return { revealed: '', masked: '● '.repeat(Math.min(total, 8)).trim(), full: cleanName, pct: 0, completedCount: 0, isComplete: false };
    const revealCount = Math.max(1, Math.ceil(total * ratio));
    const remainingCount = Math.max(0, total - revealCount);
    return {
      revealed: clusters.slice(0, revealCount).join(''),
      masked: remainingCount > 0 ? '● '.repeat(Math.min(remainingCount, 8)).trim() : '',
      full: cleanName, pct, completedCount: completedUnitsCount, isComplete: false
    };
  }

  function updateCertificateStatus() {
    const grid = document.getElementById('cert-requirements-grid');
    if (!grid || !global.TWP_EXERCISE) return;
    grid.innerHTML = '';

    const status = global.TWP_EXERCISE.getStudentUnitStatus();
    C.UNIT_META.forEach((meta, idx) => {
      const item = status[meta.id] || { done: false, score: 0, total: 0, pct: 0 };
      const card = document.createElement('div');
      card.className = item.done
        ? 'p-4 rounded-2xl bg-[#D7F8E6]/60 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 space-y-1'
        : 'p-4 rounded-2xl bg-card border border-outline/50 space-y-1';
      card.innerHTML = `
        <div class="text-xs font-bold uppercase tracking-wider ${item.done ? 'text-[#193629] dark:text-emerald-300' : 'text-muted'}">Unit ${idx + 5} • ${esc(meta.tag)}</div>
        <div class="text-sm font-bold ${item.done ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink'}">${item.done ? `✓ ผ่าน (${item.pct}%)` : 'ยังไม่สำเร็จ'}</div>
        <div class="font-mono text-xs text-muted">${item.done ? `คะแนน ${item.score}/${item.total}` : 'รอตรวจคำตอบ'}</div>
      `;
      grid.appendChild(card);
    });
  }

  function drawCertificateCanvas() {
    const canvas = document.getElementById('certificateCanvas');
    if (!canvas || !global.TWP_EXERCISE) return;
    ensureSignatureImage();
    const ctx = canvas.getContext('2d');
    const w = canvas.width = 1200;
    const h = canvas.height = 850;

    const st = global.TWP_APP ? global.TWP_APP.getCurrentStudent() : null;
    const isLogged = Boolean(st && st.isLoggedIn && st.email);
    const completedCount = isLogged ? global.TWP_EXERCISE.getCompletedUnitsCount() : 0;
    const thaiName = isLogged ? (st.nameThai || st.name || '') : '';
    const engName = isLogged ? (st.nameEnglish || '') : '';
    const revealInfo = getProgressiveRevealedName(thaiName, completedCount, 4);
    const storedCert = isLogged ? getStoredCert(st.email) : null;

    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#FFFFFF');
    bgGrad.addColorStop(0.6, '#FFFDFB');
    bgGrad.addColorStop(1, '#FFF8F5');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.lineWidth = 10; ctx.strokeStyle = '#264336'; ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#DDA11B'; ctx.strokeRect(42, 42, w - 84, h - 84);
    ctx.lineWidth = 1; ctx.strokeStyle = '#C2C8C2'; ctx.strokeRect(50, 50, w - 100, h - 100);

    [[54, 54], [w - 54, 54], [54, h - 54], [w - 54, h - 54]].forEach(([cx, cy]) => {
      ctx.fillStyle = '#DDA11B'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
    });

    if (twpLogoImg.complete && twpLogoImg.naturalWidth > 0) {
      const targetH = 68;
      const targetW = Math.round(targetH * (twpLogoImg.naturalWidth / twpLogoImg.naturalHeight));
      ctx.drawImage(twpLogoImg, (w - targetW) / 2, 62, targetW, targetH);
    } else {
      twpLogoImg.onload = () => drawCertificateCanvas();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#193629'; ctx.font = '700 24px Sarabun, sans-serif';
    ctx.fillText('บริษัท สำนักพิมพ์ ไทยวัฒนาพานิช จำกัด (TWP nex)', w / 2, 166);
    ctx.fillStyle = '#52635B'; ctx.font = '600 13px Sarabun, sans-serif';
    ctx.fillText('THAI WATANA PANICH PUBLISHING CO., LTD.  •  EXCELLENCE IN DIGITAL EDUCATION', w / 2, 192);
    ctx.fillStyle = '#264336'; ctx.font = '700 34px Sarabun, sans-serif';
    ctx.fillText('เกียรติบัตรนี้มอบให้เพื่อแสดงว่า', w / 2, 250);
    ctx.fillStyle = '#B47B0E'; ctx.font = '700 14px Sarabun, sans-serif';
    ctx.fillText('CERTIFICATE OF ACADEMIC ACHIEVEMENT', w / 2, 278);

    ctx.strokeStyle = '#E2E6E2'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(340, 298); ctx.lineTo(w - 340, 298); ctx.stroke();

    if (!isLogged) {
      ctx.fillStyle = '#9CA3AF'; ctx.font = '700 30px Sarabun, sans-serif'; ctx.fillText('● ● ● ● ● ● ● ●', w / 2, 355);
      ctx.fillStyle = '#BA1A1A'; ctx.font = '600 16px Sarabun, sans-serif';
      ctx.fillText('กรุณายืนยันตัวตนด้วย Email เพื่อสะสมความก้าวหน้าและปลดล็อกชื่อบนเกียรติบัตร (0%)', w / 2, 396);
    } else if (revealInfo.isComplete) {
      ctx.fillStyle = '#193629'; ctx.font = '700 42px Sarabun, sans-serif'; ctx.fillText(thaiName, w / 2, 354);
      if (engName) { ctx.fillStyle = '#264336'; ctx.font = '600 24px Sarabun, sans-serif'; ctx.fillText(`(${engName})`, w / 2, 392); }
    } else {
      ctx.fillStyle = '#193629'; ctx.font = '700 38px Sarabun, sans-serif';
      ctx.fillText(revealInfo.revealed + (revealInfo.masked ? ' ' + revealInfo.masked : ''), w / 2, 352);
      if (engName) {
        const engRev = getProgressiveRevealedName(engName, completedCount, 4);
        ctx.fillStyle = '#264336'; ctx.font = '600 22px Sarabun, sans-serif';
        ctx.fillText(`(${engRev.revealed}${engRev.masked ? ' ' + engRev.masked : ''})`, w / 2, 388);
      }
      ctx.fillStyle = '#B47B0E'; ctx.font = '600 15px Sarabun, sans-serif';
      ctx.fillText(`กำลังปลดล็อกเกียรติบัตร ${revealInfo.pct}% (${revealInfo.completedCount}/4 บท) • ทำแบบฝึกหัดให้ครบเพื่อปลดล็อกชื่อเต็ม`, w / 2, 422);
    }

    ctx.fillStyle = '#52635B'; ctx.font = '600 20px Sarabun, sans-serif';
    const schoolText = isLogged ? `${st.school || '-'} • ระดับชั้นมัธยมศึกษาปีที่ 6 (สำเร็จการศึกษาขั้นพื้นฐาน)` : 'ระดับชั้นมัธยมศึกษาปีที่ 6 (สำเร็จการศึกษาขั้นพื้นฐาน)';
    ctx.fillText(schoolText, w / 2, isLogged && revealInfo.isComplete ? 444 : 458);

    ctx.fillStyle = '#193629'; ctx.font = '400 19px Sarabun, sans-serif';
    ctx.fillText('ได้ผ่านการทดสอบและประเมินทักษะภาษาอังกฤษออนไลน์ตามหลักสูตรสากล', w / 2, 506);
    ctx.font = '700 23px Sarabun, sans-serif';
    ctx.fillText('Get INVOLVED! ม.6 ภาคเรียนที่ 2 (Units 5 – 8)', w / 2, 542);
    ctx.fillStyle = '#264336'; ctx.font = '600 18px Sarabun, sans-serif';
    ctx.fillText('มาตรฐานการเรียนรู้ภาษาอังกฤษระดับมัธยมศึกษาตอนปลาย (TWP nex Standard)', w / 2, 578);

    ctx.strokeStyle = '#DCE2DC'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(100, 678); ctx.lineTo(w - 100, 678); ctx.stroke();

    // Optional real image signature ([ECERT-IMG-SIG] — never CSS cursive)
    if (sigImg && sigImg.complete && sigImg.naturalWidth > 0) {
      const sh = 46;
      const sw = Math.min(180, Math.round(sh * (sigImg.naturalWidth / sigImg.naturalHeight)));
      ctx.drawImage(sigImg, 100, 624, sw, sh);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#193629'; ctx.font = '700 17px Sarabun, sans-serif';
    ctx.fillText('ฝ่ายพัฒนานวัตกรรมการเรียนรู้ดิจิทัล', 100, 714);
    ctx.fillStyle = '#52635B'; ctx.font = '400 15px Sarabun, sans-serif';
    ctx.fillText('บริษัท สำนักพิมพ์ ไทยวัฒนาพานิช จำกัด (TWP nex)', 100, 740);

    ctx.textAlign = 'center';
    const sealed = isLogged && revealInfo.isComplete;
    ctx.beginPath(); ctx.arc(w / 2, 722, 30, 0, Math.PI * 2);
    ctx.strokeStyle = sealed ? '#DDA11B' : '#C2C8C2'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = sealed ? '#B47B0E' : '#6B7280'; ctx.font = '700 12px Sarabun, sans-serif';
    ctx.fillText(sealed ? 'VERIFIED' : (isLogged ? 'PROGRESS' : 'LOCKED'), w / 2, 719);
    ctx.fillText(sealed ? 'TWP NEX' : `${revealInfo.pct}%`, w / 2, 735);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#193629'; ctx.font = '700 16px Sarabun, sans-serif';
    ctx.fillText(`วันที่ออกเอกสาร: ${C.formatThaiDateNow()}`, w - 100, 714);
    ctx.fillStyle = '#52635B'; ctx.font = '600 14px Sarabun, sans-serif';
    const serial = sealed ? ((storedCert && storedCert.serial) || C.buildCertSerial(st.id, st.email)) : 'PENDING COMPLETION';
    ctx.fillText(`Serial: ${serial}`, w - 100, 740);
  }

  function downloadCertificateImage() {
    const st = global.TWP_APP ? global.TWP_APP.getCurrentStudent() : null;
    if (!st || !st.isLoggedIn) { alert('กรุณาเข้าสู่ระบบด้วย Email ก่อนดาวน์โหลดเกียรติบัตรครับ'); return; }
    const completed = global.TWP_EXERCISE.getCompletedUnitsCount();
    if (completed < 4 && !confirm(`คุณทำครบแล้ว ${completed}/4 บทเรียน เกียรติบัตรจะยังเป็นฉบับตัวอย่างที่ยังไม่ปลดล็อกชื่อเต็ม ต้องการดาวน์โหลดหรือไม่?`)) return;
    const canvas = document.getElementById('certificateCanvas');
    if (!canvas) return;
    const link = document.createElement('a');
    const safeName = String(st.nameEnglish || st.nameThai || 'Student').replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_');
    link.download = `TWP_nex_Certificate_M6_${safeName}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  async function verifyCertSerial() {
    const inp = document.getElementById('cert-verify-input');
    const out = document.getElementById('cert-verify-result');
    const serial = (inp ? inp.value : '').trim();
    if (!serial) {
      if (out) out.innerHTML = '<span class="text-amber-700 font-semibold">⚠️ กรุณาระบุรหัส Serial เช่น TWP-M6-CERT-2026-XXXXX</span>';
      return;
    }
    if (out) out.innerHTML = '<span class="text-forest font-semibold">⏳ กำลังตรวจสอบทะเบียนเกียรติบัตร...</span>';
    const res = await global.TWP_API.verifyCertificate(serial);
    if (!out) return;
    if (res && res.ok && res.data && res.data.valid && res.data.certificate) {
      const c = res.data.certificate;
      out.innerHTML = `<div class="p-3.5 rounded-xl bg-[#D7F8E6] text-[#193629] text-xs space-y-1"><div class="font-bold">✅ ยืนยันเกียรติบัตรฉบับจริง (ออกโดย TWP nex)</div><div>ชื่อ: <strong>${esc(c.nameThai)}</strong> (${esc(c.nameEnglish)}) • ${esc(c.school)}</div><div class="font-mono">Serial: ${esc(c.serial)} • คะแนนเฉลี่ย ${c.avgPct}% • วันที่ ${esc(c.issuedDate)}</div></div>`;
    } else {
      out.innerHTML = `<div class="p-3 rounded-xl bg-[#FFDAD6] text-[#93000A] text-xs font-semibold">✕ ${esc((res && res.message) || 'ไม่พบรหัสเกียรติบัตรนี้ในระบบ')}</div>`;
    }
  }

  global.TWP_CERT = { updateCertificateStatus, drawCertificateCanvas, downloadCertificateImage, verifyCertSerial };
})(window);
