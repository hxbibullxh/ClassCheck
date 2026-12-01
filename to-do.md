# ClassCheck implementation backlog

**Status vocabulary:** `[ ]` not started · `[~]` in progress · `[x]` implemented and verified · `[!]` blocked by external dependency/manual setup.

Do not tick boxes based on code generation alone. Run the relevant check first.

**Verified on 1 Dec 2026:** backend 68/68, portal typecheck/lint/unit 23/23, Playwright 8/8, Android unit 23/23, Android lint 0 errors, default APK and offline LAN APK built. Full traceability: `docs/TEST_EVIDENCE.md`. A real phone completed a check-in on 30 Nov 2026; device-only edge cases remain `[!]` or `PARTIAL`.

## P0 — Foundation
- [x] Inspect toolchain, repo state and available MCP/skills; record findings. (Windows, Node 26, JDK 25, SDK 35, Docker.)
- [x] Create monorepo structure and root README/run scripts. (`backend/`, `lecturer-portal/`, `android-app/`, `docs/`; commands in README.)
- [x] Create Next.js TypeScript lecturer portal and verify production build. (`npm run build` exit 0, all 14 route entries.)
- [x] Create Android Kotlin/Compose app and verify Gradle build. (`assembleDebug` BUILD SUCCESSFUL; default APK 12,550,422 bytes; online presentation APK 12,589,960 bytes; offline LAN APK 12,550,450 bytes, SHA-256 `B4DD2471…`.)
- [x] Configure Supabase project skeleton and local config; document Docker/CLI requirements. (API 55321, DB 55322; README, `docs/DECISIONS.md` ADR-006.)
- [x] Add SQL migration for profiles, courses, enrolments, classrooms, sessions, QR tokens, attendance and audit records. (`0001_initial_schema.sql`, `0002_hardening.sql`.)
- [x] Enable RLS and create least-privilege policies; test role boundaries. (Backend `L1`–`L6`, `A1`–`A8`, `R6`–`R8`.)
- [x] Add fictitious seed data and repeatable reset instructions. (`seed.sql`; `supabase db reset` in README.)

## P0 — Backend core
- [x] Implement lecturer role/course ownership verification. (`A1`–`A3`, `A6`–`A8`, `R6`–`R8`.)
- [x] Implement create/open/close session operations. (`A4`, `W3`, Playwright lecturer flow.)
- [x] Implement cryptographically random QR token generation, SHA-256 storage, expiry and revocation. (`Q4`–`Q14`; 43-char tokens, hash-only rows.)
- [x] Implement public session preview that leaks no sensitive information. (`Q1`, `Q2`; role-based Playwright token test.)
- [x] Implement check-in payload validation and roster/enrolment verification. (`C4`, `C9`–`C12`.)
- [x] Implement location timestamp/accuracy/bounds checks and server-side Haversine calculation. (`C6`–`C8`; inside/outside distances verified.)
- [x] Implement transaction-safe attendance insertion; unique `(session_id, student_id)` constraint. (`C3`, `CC2`, `CC3`; one row under simultaneous requests.)
- [x] Implement safe structured errors and rate-limiting strategy. (Stable error codes across all functions; `RATE_LIMITED` handling; `H1`–`H4`.)
- [x] Add backend function tests for valid and invalid cases. (`backend/tests/integration.mjs`, 68/68.)

## P0 — Lecturer web portal
- [x] Lecturer sign-in and server-side role guard. (Staff-only action + `requireStaffPage`; Playwright tests 6–8.)
- [x] Dashboard with courses and recent sessions. (Screenshot `02-lecturer-dashboard.png`.)
- [x] Create-session form with validated time window, classroom and radius. (Server action validation; screenshot `03-create-session.png`.)
- [x] Live QR display, expiry countdown, refresh and close. (Playwright lecturer flow; screenshot `04-live-session-qr.png`.)
- [x] Live attendance register and count. (15-second refresh; backend `R1`–`R3`.)
- [x] Protected CSV export. (Backend `R4`, `R5`, `R7`, `R8`.)
- [x] Loading, empty, error, success and responsive states. (Implemented; browser happy/denied/network paths exercised.)

## P0 — Student web fallback
- [x] `/check-in` route handles expected ClassCheck URL only. (Strict parser; Playwright malformed-link test.)
- [x] Session preview resolves with server-provided summary. (Backend `Q1`; Playwright check-in.)
- [x] Username and registration number form with inline validation. (Vitest validation tests; Playwright form.)
- [x] Explain purpose of location before requesting it. (Screenshot `06-mobile-verify-location.png`.)
- [x] Request one browser geolocation fix; handle denial, unavailable, timeout and poor accuracy. (Permission-denied path executed; unavailable/timeout mapping unit-tested only.)
- [x] Submit to the same server check-in function used by Android. (`POST /functions/v1/check-in`; Playwright happy path.)
- [x] Show explicit server-confirmed receipt or stable rejection reason. (Screenshot `08-check-in-success.png`; error copy map.)
- [x] App Link/web fallback behaviour and safe URL allow-list. (Web fallback + Android allow-list done; App Links deliberately not configured — ADR-009.)

## P0 — Android student application
- [x] Compose navigation and visual foundation. (Home, Identity, Scanner, CheckIn, History, Privacy; APK build.)
- [x] Welcome/identity form, home/scan, session preview, confirmation, result/history and privacy screens. (All present in `android-app/app/src/main/java/com/classcheck/app/ui`.)
- [x] QR scanner and strict QR URL parser. (Code Scanner wired; `CheckInLinkParserTest` 12/12; a real phone check-in was confirmed, but dim-light/scan-retry conditions were not instrumented — TC-22 PARTIAL.)
- [x] API client, repositories, ViewModels and typed error mapping. (Retrofit/OkHttp, `ApiError` mapping, unit-tested validators.)
- [x] Foreground one-shot location flow with rationale and permission states. (Fused Location adapter; no background permission; real phone check-in recorded — TC-23 process recreation still untested.)
- [x] Check-in integration and result receipt. (Repository + ViewModel; APK built.)
- [x] Room cache for server-confirmed receipts and history screen. (Room schema/repository; device UI untested — TC-27.)
- [x] DataStore preferences; no sensitive credential/location storage. (Identity re-entry, no coordinates persisted locally.)
- [x] Android App Link intent handling where domain configuration exists. (No domain configured; intentionally omitted rather than falsely declared — ADR-009.)
- [x] No background location permission; verify merged manifest. (`security-scans-2026-11-23.txt`: no `ACCESS_BACKGROUND_LOCATION`.)

## P0 — QA and release
- [x] Unit tests for validation, QR parsing, Haversine and API mapping. (Android 23/23; Haversine verified through backend `C2`/`C8` distance results rather than a standalone unit test.)
- [x] Backend tests for session, token, enrolment, geofence and duplicate cases. (68/68.)
- [x] Web form and route tests. (Playwright 8/8; Vitest 23/23.)
- [x] Playwright critical-path tests if available. (8/8 against real local backend.)
- [!] Compose UI/instrumented tests. (APK build and lint pass; instrumented tests blocked — no device lab or emulator for automation.)
- [!] Full manual device matrix: dim-light scanning, process death, TalkBack, location-services-off/timeout. (A real phone happy-path check-in passed on 30 Nov 2026; the remaining cases are still unverified — TC-15, TC-22, TC-23, TC-24.)
- [x] Verify RLS/access boundaries and scan build outputs for secrets. (`L1`–`L6`; 0 service-role hits in APK/web/source.)
- [x] Build Android debug APK if Android SDK is available. (Built and copied to repository root.)
- [x] Update test evidence and course traceability. (`docs/TEST_EVIDENCE.md`, filled `docs/test-cases.csv`.)

## P1 — Enhancements only after P0 passes
- [ ] Lecturer audit-reason override.
- [ ] Student authenticated identity using university email OTP/SSO.
- [ ] CSV formatting polish and optional attendance filtering.
- [ ] QR refresh animation and live dashboard updates.
- [ ] Additional accessibility and small-screen polish.

## Final handoff
- [x] Update README with exact setup commands and env configuration.
- [x] Include actual screenshots and demo data instructions. (`docs/screenshots/`, `docs/DEMO_AND_SUBMISSION.md`.)
- [x] Prepare 5–7 minute demo run sheet and test evidence. (Demo sections 2, 11 and 12; evidence logs.)
- [x] Add and verify the offline LAN one-command startup/stop scripts. (`start-local.ps1` full run: Docker, Supabase, portal build, offline APK, classroom, session, endpoint checks and `-Probe` `201 RECORDED`; `stop-local.ps1` stopped only the portal and left Docker running.)
- [x] Add and verify the optional public-tunnel startup/stop scripts. (`start-presentation.ps1` rebuilt the portal and APK against live tunnels and passed public endpoint checks; `stop-presentation.ps1` freed port 3000, stopped both tunnels and removed the PID file. Evidence: `docs/test-evidence/presentation-tunnel-2026-11-27.txt`.)
- [!] Re-run the optional tunnel script after the Gradle wait fix. The 29 Nov run rebuilt the portal and APK but hung on the Gradle daemon; the fix is in place, and the LAN runner (the primary path) now builds offline successfully, but the tunnel path itself has not been re-run cleanly. Evidence: `docs/test-evidence/presentation-tunnel-2026-11-29.txt`.
- [x] Write the offline runbook, UML/OOP analysis, SDLC/lifecycle document and final report draft. (`docs/OFFLINE_RUNBOOK.md`, `docs/UML_AND_OOP.md`, `docs/SDLC_AND_LIFECYCLE.md`, `docs/PROJECT_REPORT.md`.)
- [x] Re-run the full automated suite after moving the classroom to the laptop venue. (Backend 68/68, Playwright 8/8, portal 23/23; the backend now reads the live classroom centre.)
- [x] Record the physical-phone check-in evidence without overstating coverage. (Database row for `demo.student01` at `2026-11-30 07:36:43Z`; remaining device cases marked `PARTIAL`/`[!]`.)
- [x] Initialize the git repository, audit ignored secrets, commit and create a bundle. (Commits on `main`; working tree clean; 182 tracked files; `.run/`, `.env.local`, `local.properties`, APKs, Supabase temp state and third-party `reference/` material excluded. Bundle: `ClassCheck_AI_Build_Package.bundle`; the final handoff message records its current SHA-256.)
- [!] Push to a remote. (No remote configured and no GitHub CLI or credentials found on this machine. The local repository and bundle are ready; add a remote and push when credentials are available.)
- [x] Fill the submission fields in `docs/PROJECT_REPORT.md`. (Group 3's 15 names/student IDs and the 1 December 2026 date are filled in; institution recorded as MIU; supervisor field omitted by request; the department-specific reference placeholder was removed.)
- [x] Report pass/fail/blocked statuses and all remaining setup requirements. (Summary above; details in `docs/TEST_EVIDENCE.md` and the final handoff message.)
