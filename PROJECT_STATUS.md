# PROJECT_STATUS — TWP nex Get INVOLVED! M.6

- **Entity_ID:** `ENT-TWP`
- **App Version:** `v2.3.0 (2026-12-20)`
- **Lifecycle Stage:** `Production` (Pending GAS New Version Deploy for v2.3.0)
- **Repository:** `https://github.com/Doit-on/Exercise_Get-M6.git`
- **Database Sheet:** `TWP_GetInvolved_M6_Database`

---

## 2-Minute Rollback Checkpoint (`[ROLLBACK-PLAYBOOK]`)
- **Last Known-Good Git Baseline:** Clean PDPA-compliant root commit `v2.3.0 (2026-12-20)` on `main` (legacy commits containing real student roster files were permanently purged)
- **Last Known-Good GAS Deployment Version:** `v2.0-HighSchool` (Live `/exec` ID `AKfycbwtEmVMFSWmqF3-cIUtuIIa3QvLUNZ9QY28DNsBND8L_7RmrJ1kVic7bfc5tbUnSLoT4g`)
- **Rollback Steps (< 2 min):**
  1. GAS: `Deploy > Manage deployments > Edit > select prior stable version > Deploy`
  2. Frontend: `git revert HEAD && git push origin main`

---

## [DONE]
- **`v2.3.0 (2026-12-20)`** — Master Standard v2.2.3 Security Hardening, PDPA History Purge, Modular Refactor & TWP nex Rebrand:
  - Replaced brand logo with **TWP nex** (`assets/twp-nex-logo.png`, proportional rendering on header and High-DPI E-Certificate Canvas).
  - Permanently removed leaked 53-student PII files (`assets/students_roster_53.xlsx`, `assets/students_roster_template.csv`), hardened `.gitignore`, and purged legacy Git history via orphan root commit + `git gc --prune=now` + force push to `origin/main`.
  - Upgraded `Code.gs` (`google-apps-script.js` / `.txt`): zero destructive calls (`.clear()` removed), additive `setupAllSheets()`, `migrateSchema(dryRun)` with Drive backup, server-side Teacher PIN in `ScriptProperties` + `CacheService` brute-force lockout + `resetAuthLockout()`, `pingHealth`, `requestId` idempotency, Batch `setValues()`, `Asia/Bangkok` ISO timestamps, `Entity_ID: ENT-TWP`, and uniform `{ ok, code, message, data, meta }` envelope.
  - Refactored 2,524-line monolith `index.html` into ~385-line `index.html` + `assets/css/styles.css` + 7 modular scripts in `assets/js/` (`config.js`, `api.js`, `summary.js`, `exercise.js`, `certificate.js`, `teacher.js`, `app.js`) with `?v=2.3.0` cache-busting.
  - Eliminated hardcoded Teacher PIN/backdoor, fixed orphan `</div>` & restored Course Progress Bar, switched `fetch()` from `no-cors` to CORS-safe `text/plain;charset=utf-8` with 30s timeout + Offline Queue, added CSP meta tag, `escapeHtml()`, Dark Mode, `Esc` modal close, `beforeunload` guard, Whitelisted CDNs only, PDPA Privacy Notice badge + modal + consent checkbox + anti-sensitive-PII warning banner, `version.json`, and `verify_standards.js`.

---

## [KNOWN ISSUES]
- **Action Required (GAS Deployment):** The currently live GAS `/exec` URL is still running `v2.0-HighSchool`. Admin must paste updated `Code.gs`, run `TWP nex ม.6 > ตั้งค่ารหัสผ่านคุณครู (Set Teacher PIN)` + `สำรองและอัปเกรดคอลัมน์ (Backup & Migrate)`, and deploy **New version** (`Execute as: Me`, `Who has access: Anyone`) for `pingHealth`, `verifyEmail`, `verifyTeacherPin`, and `studentNote` to go live.

---

## [NEXT STEP]
1. Deploy updated `Code.gs` as a **New version** in Google Apps Script (`TWP_GetInvolved_M6_Database`).
2. Set Teacher PIN via Sheet menu `🎓 TWP nex ม.6 > 🔐 ตั้งค่ารหัสผ่านคุณครู`.
3. Run live probe `?action=pingHealth` and confirm `ok: true` + `meta.appVersion: "v2.3.0"`.
