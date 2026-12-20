# PROJECT_STATUS — TWP nex Get INVOLVED! M.6

- **Entity_ID:** `ENT-TWP`
- **App Version:** `v2.4.0 (2026-12-20)`
- **Lifecycle Stage:** `Production`
- **Repository:** `https://github.com/Doit-on/Exercise_Get-M6.git`
- **Live Site:** `https://doit-on.github.io/Exercise_Get-M6/`
- **Database Sheet:** `TWP_GetInvolved_M6_Database`

---

## 2-Minute Rollback Checkpoint (`[ROLLBACK-PLAYBOOK]`)
- **Last Known-Good Git Commit (Pre-v2.4.0):** `6f8df37` (`Release v2.3.0: TWP nex Get INVOLVED! M.6 (Clean PDPA-compliant baseline)`)
- **Last Known-Good GAS Deployment Version:** `v2.3.0` (`pingHealth` confirmed `ok: true`, `sheetReady: true`, `hasTeacherPin: true`)
- **Rollback Steps (< 2 min):**
  1. GAS: `Deploy > Manage deployments > Edit > select v2.3.0 > Deploy`
  2. Frontend: `git revert HEAD && git push origin main`

---

## [DONE]
- **`v2.4.0 (2026-12-20)`** — Production Classroom Readiness Upgrade (All 5 Operational Pillars):
  1. **Configurable Email Auth Policy (`WHITELIST_ONLY` / `OPEN_REGISTER`):** Enforced both client- and server-side via `Teacher_Config` (`AUTH_MODE`), plus Teacher quick-add student form (`addStudentByTeacher`) directly into `Students_DB`.
  2. **Automatic Official Certificate Registry + Public Serial Verifier:** Completing 4/4 units automatically upserts the student's official record into `Certificates` (`Certificate ID`, `Serial Hash`, `avgPct`, `Issued`), verified publicly via `?action=verifyCertificate&serial=...` on the E-Certificate tab; supports optional real HTTPS image signature (`CERT_SIG_URL`, zero CSS cursive).
  3. **Teacher Student-Notes Inbox & Two-Way Coaching Replies:** Added `assets/js/inbox.js` + `getStudentNotes` / `resolveStudentNote` (`note_status`, `teacher_reply`, `replied_at` in `Scores_Log`); students see teacher replies in a coaching banner on login.
  4. **Best/Latest Score & Retake Limit Policy:** `SCORE_POLICY` (`BEST` default or `LATEST`), `MAX_RETAKES` (`0` = unlimited or cap), and `PASSING_PERCENTAGE` (`60%`) configurable in Teacher Portal Settings tab (`updateTeacherConfig`).
  5. **Modular GAS Split & Standards Sync:** Split GAS cleanly into `Code.gs` + `TeacherCertService.gs` (both `<= 350` lines) plus 1-paste `google-apps-script.txt`; synced `v2.4.0 (2026-12-20)` across all assets.
- **`v2.3.0 (2026-12-20)`** — Master Standard v2.2.3 Security Hardening, PDPA History Purge, Modular Refactor & TWP nex Rebrand (`6f8df37`).

---

## [KNOWN ISSUES]
- **Action Required (GAS Deployment v2.4.0):** Paste updated `Code.gs` + `TeacherCertService.gs` (or single combined `google-apps-script.txt`) into Apps Script, run Sheet menu `🎓 TWP nex ม.6 > 🛡️ สำรองและอัปเกรดคอลัมน์ (Backup & Migrate)` to append `note_status`, `teacher_reply`, `replied_at` + new `Teacher_Config` policy keys safely, then Deploy **New version**.

---

## [NEXT STEP]
1. Deploy GAS `v2.4.0` New version and run `Backup & Migrate` on `TWP_GetInvolved_M6_Database`.
2. Probe `?action=pingHealth` to confirm `meta.appVersion: "v2.4.0"` + `data.policy`.
3. Add student emails into `Students_DB` (or toggle `OPEN_REGISTER` in Teacher Portal Settings) and begin classroom rollout.
