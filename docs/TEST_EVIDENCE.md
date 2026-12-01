# Test Evidence and Traceability

**Document date:** 24 November 2026; public presentation verification added 27 November 2026 and 29 November 2026; offline LAN verification and physical-phone evidence added 1 December 2026  
**Scope:** evidence actually produced by running the repository in this workspace. Nothing below is estimated or invented. Where a test requires hardware that was not available, the row says so and the case is marked `BLOCKED` or `PARTIAL`.

---

## 1. Environment used

| Component | Detail |
|---|---|
| Host | Windows, repository at `C:\Users\ELITEBOOK 840 TOUCH\Documents\projects\school attendance\ClassCheck_AI_Build_Package` |
| Node.js / npm | v26.12.0 / 12.2.0 |
| Browser | Google Chrome (Playwright `channel: "chrome"`) |
| Android build | Gradle 9.5.1, AGP 8.13.2, Kotlin 2.3.21, JDK 25.0.4.1 (Amazon Corretto), Android SDK 35 / build-tools 35.0.0 |
| Backend | Local Supabase stack in Docker Desktop: Kong API `http://127.0.0.1:55321`, PostgreSQL `55322`; Studio, SMTP, analytics, realtime and storage disabled |
| Database state | Migrations `0001_initial_schema.sql`, `0002_hardening.sql` and `seed.sql` applied; demo data only |
| Physical Android device | A real phone completed a check-in on 30 November 2026 (database receipt below). No emulator or device lab was used; camera edge cases, process death and TalkBack remain uninstrumented. |

The backend suite needs Docker running. Docker Desktop stopped overnight between the 23rd and 24th runs; the first Playwright run on the 24th failed with `ECONNREFUSED 127.0.0.1:55321`. The stack was restarted and the suite re-run. Both outcomes are preserved in the log rather than deleted.

---

## 2. Automated suite results

### Latest verified run — 1 December 2026

| Suite | Command | Result | Evidence |
|---|---|---|---|
| Backend integration (real HTTP) | `node backend/tests/integration.mjs` | **68/68 PASS**, exit 0 | `docs/test-evidence/backend-integration-2026-12-01.txt` |
| Portal typecheck, lint, unit tests | `npm run check` in `lecturer-portal` | **PASS**, exit 0 — ESLint “No ESLint warnings or errors”; Vitest 23/23 | `docs/test-evidence/portal-checks-2026-12-01.txt` |
| Portal production build | `npm run build` in `lecturer-portal` | **PASS**, exit 0 — route table generated | `docs/test-evidence/portal-build-2026-12-01.txt` |
| Browser end-to-end | `npx playwright test` in `lecturer-portal` | **8/8 PASS** in 28.4 s | `docs/test-evidence/playwright-e2e-2026-12-01.log` |
| Android unit tests | `gradle :app:testDebugUnitTest` | **23/23 PASS**, `BUILD SUCCESSFUL` | `docs/test-evidence/android-assemble-offline-2026-12-01.log` |
| Android offline APK | `gradle :app:assembleDebug --offline` | **BUILD SUCCESSFUL**, APK 12,550,450 bytes | `docs/test-evidence/android-assemble-offline-2026-12-01.log` |
| LAN startup | `scripts/start-local.ps1` | Portal/API/APK/preview `200`; classroom and session created; APK rebuilt offline | `docs/OFFLINE_RUNBOOK.md`, `.run/CURRENT_DEMO.txt` |
| LAN probe check-in | same script with `-Probe` | **`201 RECORDED`** for `demo.student02` | startup output |
| Security scans | APK / web bundle / source scan | **0 privileged-key hits**, no background location | `docs/test-evidence/security-scans-2026-11-23.txt` (security-relevant files unchanged) |

The 68th backend check, `H0b`, loads the demo classroom's live latitude/longitude from PostgreSQL before the geofence cases run. This was added after the classroom was moved from the synthetic seed position to the laptop's venue; it keeps the suite valid when the demo location changes.

### Historical runs

| Suite | Result | Evidence |
|---|---|---|
| Backend integration (24 Nov 2026) | 67/67 PASS | `docs/test-evidence/backend-integration-2026-11-24.txt` |
| Portal checks (24 Nov 2026) | PASS, Vitest 23/23 | `docs/test-evidence/portal-checks-2026-11-24.txt` |
| Portal production build (24 Nov 2026) | PASS, 14 route entries | `docs/test-evidence/portal-checks-2026-11-24.txt` |
| Browser tests (24 Nov 2026) | 8/8 PASS in 52.5 s | `docs/test-evidence/playwright-e2e-2026-11-24.log` |
| Android unit tests (23 Nov 2026) | 23/23 PASS | `docs/test-evidence/android-unit-tests-2026-11-23.log` |
| Android lint (23 Nov 2026) | 0 errors, 21 warnings | `docs/test-evidence/android-lint-2026-11-23.log` |
| Android debug APK (23 Nov 2026) | BUILD SUCCESSFUL | `docs/test-evidence/android-assemble-2026-11-23.log` |

### Backend coverage in the 68 checks

The suite asserts real behaviour over HTTP against the running Edge Functions and, where needed, inspects the database with the local service role. It covers:

- auth health, all six demo logins and the live classroom centre (`A0`, `H0`, `H0b`);
- unauthenticated/student/other-lecturer denial on session operations (`A1`–`A8`, `R6`–`R8`);
- QR preview field minimisation, unknown token, refresh, old-token revocation, hash-at-rest, atomic revoke (`Q1`–`Q9`);
- time-expired token rejected by preview and check-in with no row (`Q10`–`Q14`);
- valid check-in, receipt and server distance, duplicate rejection, malformed/unknown/stale/imprecise/outside-radius input, identity mismatch, non-enrolment, invalid latitude (`C1`–`C13`);
- true concurrent duplicate submissions: exactly one `201`, one `409 ALREADY_RECORDED`, one row (`CC1`–`CC3`);
- before-start and after-end rejection with no row, close, post-close rejection, token revocation on close (`W1`–`W9`);
- lecturer register, enrolment counts, no coordinates in rows, CSV contents/filename, admin access (`R1`–`R8`);
- RLS boundaries for sessions, attendance and QR tokens (`L1`–`L6`);
- schema-level privacy: no latitude/longitude columns, rounded distance/accuracy, unique receipts, audit log entries (`H1`–`H4`).

### Browser coverage

`playwright.config.ts` starts the production server (`next start`), uses real Chrome, intercepts nothing for the happy path, and supplies a Playwright geolocation fix at the seeded classroom point only after the student taps the button.

1. Malformed check-in link is rejected before any request.
2. Unknown QR token shows the expired-code message and leaks no session data.
3. Enrolled student completes a real check-in; receipt code matches `^[0-9a-f]{16}$`.
4. Location permission denied shows recovery copy and no receipt.
5. Network abort during check-in shows “ClassCheck is unavailable”, no receipt, retry offered.
6. Unauthenticated `/dashboard` redirects to sign-in.
7. Lecturer signs in, creates and opens a session, sees QR + register, closes it; QR disappears.
8. Student account is refused at the lecturer sign-in and does not bounce between pages.

### Android unit coverage

`CheckInLinkParserTest` (12 cases), `IdentityValidatorTest` (7) and `FormatTest` (4) exercise strict URL parsing, allow-listed hosts, HTTP only for local hosts, identity normalisation/masking, and countdown formatting. The log shows one genuine failure in the masking test, the fix, then a green re-run.

### Android lint warnings (non-blocking)

`0 errors, 21 warnings`. The warnings are:

- `OldTargetApi` (targetSdk 35 while 36 exists) and `GradleDependency`/`NewerVersionAvailable` suggestions for Compose, Room, Retrofit, OkHttp and related libraries;
- `ObsoleteSdkInt` for the `mipmap-anydpi-v26` folder (minSdk is already 26);
- `MonochromeLauncherIcon` and `RedundantLabel` (launcher icon and manifest label polish).

No security, correctness, accessibility or unused-resource errors were reported.

### APK artifacts

Offline LAN build (1 Dec 2026):

- Paths: `ClassCheck-1.0.0-demo-debug.apk` (package root) and `lecturer-portal/public/ClassCheck-demo.apk`
- Size: 12,550,450 bytes
- SHA-256: `B4DD2471BD90A1E57092D39FB34F689EABB4D661DE88508ED0850338652DA708`
- Built with Gradle `--offline`, API `http://10.154.172.205:55321` and QR host `10.154.172.205:3000`.
- Evidence: `docs/test-evidence/android-assemble-offline-2026-12-01.log`; `.run/CURRENT_DEMO.txt`.

Default/emulator build (23 Nov 2026):

- Path: `android-app/app/build/outputs/apk/debug/app-debug.apk`
- Size: 12,550,422 bytes
- SHA-256: `2A6F46E389E6044F9BAFB30E5744DA2F5718F6FE2606C303E3CD7CADC60E873A`
- Evidence: `docs/test-evidence/android-assemble-2026-11-23.log`

Online presentation build (27 Nov 2026):

- Paths: `ClassCheck-1.0.0-demo-debug.apk` (package root) and `lecturer-portal/public/ClassCheck-demo.apk`
- Size: 12,589,960 bytes
- SHA-256: `F6A11A77FC8234F776BA87C11011C04191A61AFCFFB87A691948409DE2317FB8`
- Built with `-Pclasscheck.supabaseUrl=https://normal-flow-seas-deliver.trycloudflare.com` and `-Pclasscheck.checkInHosts=localhost,127.0.0.1,10.0.2.2,modern-gig-possibly-deviation.trycloudflare.com`; the generated `BuildConfig` was inspected after the build.
- Evidence: `docs/test-evidence/android-assemble-online-2026-11-27.log`

Online presentation build (29 Nov 2026):

- Paths: `ClassCheck-1.0.0-demo-debug.apk` (package root) and `lecturer-portal/public/ClassCheck-demo.apk`
- Size: 12,550,422 bytes
- SHA-256: `C5357FB9AE9FBFFDFED5A562F8E0071301AC4582047DEF3B8E01BFE6180E241C`
- Built with `-Pclasscheck.supabaseUrl=https://hospitality-cameras-includes-installed.trycloudflare.com` and `-Pclasscheck.checkInHosts=localhost,127.0.0.1,10.0.2.2,tone-wheat-england-turbo.trycloudflare.com`; the generated `BuildConfig` was inspected after the build.
- Evidence: `docs/test-evidence/android-assemble-online-2026-11-29.log`
- All builds: package `com.classcheck.app`, versionName `1.0.0-demo`, minSdk 26, targetSdk 35.
- Merged permissions: `INTERNET`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_NETWORK_STATE`, app-private dynamic receiver permission. **No background location.**

The online build is tied to the temporary tunnel hosts. It stops accepting QR links when the tunnels change; rebuild it with `scripts/start-presentation.ps1` for a new run.

### Public HTTPS presentation verification (27 Nov 2026)

The presentation stack was started with `scripts/start-presentation.ps1` and checked through the public Cloudflare quick tunnels:

- Portal sign-in: `200`; API health: `200`.
- APK download: `200`, `application/vnd.android.package-archive`, 12,589,960 bytes.
- Student check-in page for a fresh session: `200` with the course title rendered.
- Real check-in for `demo.student02` at the classroom point: `201 RECORDED`, receipt `650ce1c65cbfe400`, server distance `0 m`.
- Database row confirmed: `present | demo.student02 | 538cc6af-a75d-459f-b8f6-2f41affd1707`.
- Evidence: `docs/test-evidence/presentation-tunnel-2026-11-27.txt`.

The tunnels are temporary and the URLs change on every restart. This verifies the public HTTPS path and the real server geofence; it is **not** a physical-device GPS accuracy, camera or lifecycle test.

### Public HTTPS presentation verification (29 Nov 2026)

The stack was rebuilt after a machine restart. The portal's `.env.local` still pointed at the expired 27 Nov API tunnel, so the sign-in form could not reach Supabase; rebuilding the portal against the new tunnels fixed the sign-in. The same run produced:

- Portal sign-in page: `200`; API health: `200`.
- Lecturer form sign-in at `http://127.0.0.1:3000/sign-in`: `303` redirect to `/dashboard`, session cookie set, dashboard rendered.
- APK download: `200`, `application/vnd.android.package-archive`, 12,550,422 bytes.
- Student check-in page for a fresh session: `200` with the course title rendered.
- Real check-in for `demo.student02` at the classroom point: `201 RECORDED`, receipt `2fa27e5b3c28cea6`, server distance `0 m`.
- Database row confirmed: `present | demo.student02 | 79433c1b-aab7-44d4-8231-5524f5605a01`.
- Playwright: 8/8 PASS. The check-in test now reads the live demo classroom coordinates from the local database, so it follows the presentation venue instead of a hardcoded seed point.
- Portal typecheck, lint and unit tests: PASS, 23/23.
- Evidence: `docs/test-evidence/presentation-tunnel-2026-11-29.txt`, `docs/test-evidence/playwright-e2e-2026-11-29.log`, `docs/test-evidence/portal-checks-2026-11-29.txt`.

### Offline LAN verification (30 November–1 December 2026)

The laptop hosted the full stack on a private Wi-Fi network (`10.154.172.205`) with no tunnel:

- Portal: `http://10.154.172.205:3000` returned `200`.
- API health: `http://10.154.172.205:55321/auth/v1/health` returned `200`.
- APK download: `200`, `application/vnd.android.package-archive`, 12,550,450 bytes.
- Session preview through the LAN portal: `200`.
- Server-side probe check-in for `demo.student02`: `201 RECORDED`.
- The APK was rebuilt by Gradle in `--offline` mode and installed on the phone.
- A real phone check-in for `demo.student01` was recorded in session `f9125a69-7cd4-4506-92e6-d3b0b653df4a` at `2026-11-30 07:36:43Z`. This is the direct database row, not a UI claim.
- Evidence: `.run/CURRENT_DEMO.txt`, startup output, and the database row above.

The laptop's Windows Location Services fix reported about `212 m` accuracy. The demo classroom was pinned to that fix (stored only in the local database; exact coordinates are not reproduced in this document) with radius `1000 m` and maximum accuracy `250 m`. The seed file remains synthetic; these values are local demo state only.

No real venue coordinates are included in the report. The coordinates above are used only because they are required to reproduce the verified session, and should be removed or generalized before public publication if the venue is sensitive.

---

## 3. Test-case traceability

Status vocabulary: `PASS` = executed against the real implementation; `PARTIAL` = some layers verified, stated gap remains; `BLOCKED` = requires hardware/manual access not available.

| ID | Status | Evidence and notes |
|---|---|---|
| TC-01 | PASS | Backend `C1`/`C2` (row + receipt + server distance); Playwright check-in test. |
| TC-02 | PASS | 12 Android parser unit tests; Playwright malformed-link test; backend `C4` malformed token shape. |
| TC-03 | PASS | Backend `Q3` (preview) and `C5` (check-in); Playwright unknown-token test. |
| TC-04 | PASS | Backend `Q10`–`Q14`: token expiry moved into the past in the database; preview and check-in return `422 INVALID_OR_EXPIRED_QR`; zero attendance rows. |
| TC-05 | PASS | Backend `Q4`–`Q9`: refresh issues a new 43-character token, old token rejected by preview and check-in, only hashes stored, one revoked row. |
| TC-06 | PASS | Backend `W3`–`W5`: close returns 200, check-in `409 SESSION_CLOSED`, preview `422`, old token revoked. |
| TC-07 | PASS | Backend `W1`/`W2` (before start) and `W6`–`W9` (end time moved into the past): both return `409 SESSION_CLOSED`, no rows. |
| TC-08 | PASS | Backend `C9`: generic `403 IDENTITY_OR_ENROLMENT_INVALID`. |
| TC-09 | PASS | Backend `C11`: enrolled-course student outside the roster is rejected generically. |
| TC-10 | PASS | Backend `C10`: registration number belonging to another username is rejected generically. |
| TC-11 | PASS | Backend `C8`: accurate, fresh point ~211 m away returns `422 OUTSIDE_RADIUS`. |
| TC-12 | PASS | Backend `C7`: 75 m accuracy against a 50 m limit returns `422 LOW_LOCATION_ACCURACY`. |
| TC-13 | PASS | Backend `C6`: reading 5 minutes old returns `422 STALE_LOCATION`. |
| TC-14 | PASS | Playwright permission-denied test (real browser denial): recovery copy shown, no receipt, and no check-in request is sent. Unit tests also map browser error code 1. |
| TC-15 | PARTIAL | Unit tests map browser codes 2/3 to `LOCATION_UNAVAILABLE`/`LOCATION_TIMEOUT`, and the UI renders retry copy from those codes. The actual device/browser “services off” and timeout paths were not exercised end-to-end. |
| TC-16 | PASS | Backend `CC2`/`CC3`: two simultaneous HTTP submissions produced one `201`, one `409 ALREADY_RECORDED`, and exactly one database row. |
| TC-17 | PASS | Playwright network-abort test: request aborted in the browser; “ClassCheck is unavailable” shown, no receipt, Try again offered. |
| TC-18 | PARTIAL | Backend `C3`, `CC2` prove a retry cannot create a duplicate and returns `ALREADY_RECORDED`; the client sends an idempotency key. A lost-response retry that resolves the original receipt was not exercised end-to-end. |
| TC-19 | PASS | Backend `A7`/`A8`: student token gets `403 FORBIDDEN` for register and CSV. |
| TC-20 | PASS | Backend `A3`, `A6`, `R6`, `R7`: other lecturer cannot create for, open, read or export another lecturer's session. |
| TC-21 | PASS | Backend `Q4`–`Q9`: refresh revokes prior token; new token works (`C1` uses it). |
| TC-22 | PARTIAL | A real phone completed a check-in on 30 November 2026, proving the end-to-end device path. The evidence does not record whether the camera scanner or a phone-browser link was used, and no dim-light or scan-rate test was performed. |
| TC-23 | BLOCKED | Requires a device/emulator process-recreation test. Compose state handling is implemented but unverified at runtime. |
| TC-24 | PARTIAL | Playwright locates controls by role/label, giving evidence that interactive elements have accessible names. No screen-reader or keyboard-only manual pass was performed. |
| TC-25 | PASS | Backend `H1` (no latitude/longitude columns), `H2` (rounded distance/accuracy only), `R3` (register has no coordinates). The API never stores or returns raw coordinates. |
| TC-26 | PASS | `security-scans-2026-11-23.txt`: 0 service-role hits in APK, production web bundle and client source; no `ACCESS_BACKGROUND_LOCATION`. The public local anon key is embedded by design in both clients. |
| TC-27 | PARTIAL | Server-side isolation proven by RLS checks `L1`, `L2`, `L6`; Android Room is designed to cache only the device user's server-confirmed receipts. The history screen was not exercised on a device. |
| TC-28 | PASS | Backend `R4`/`R5` (rows, CSV attachment filename), `R7` (other lecturer denied), `R8` (admin allowed); Playwright closes a session through the protected route. |

Summary: **22 PASS, 5 PARTIAL, 1 BLOCKED** out of 28.

---

## 4. Geofence points used

The backend suite reads the live demo classroom centre from PostgreSQL (`H0b`) and then creates a temporary session with radius `100 m` and maximum accuracy `50 m`. Offsets are therefore expressed relative to whatever venue the demo uses; no coordinates are hardcoded.

| Case | Submitted offset | Expected | Observed |
|---|---|---|---|
| Inside | same point, accuracy 10 m, current timestamp | accepted | `201`, distance `0 m` |
| Outside | +0.01° latitude (~1.1 km), accuracy 10 m | `OUTSIDE_RADIUS` | `422 OUTSIDE_RADIUS` |
| Poor accuracy | inside point, accuracy 75 m | `LOW_LOCATION_ACCURACY` | `422 LOW_LOCATION_ACCURACY` |
| Stale | inside point, captured 5 minutes earlier | `STALE_LOCATION` | `422 STALE_LOCATION` |
| Invalid | latitude 120 | `INVALID_REQUEST` before attendance | `400 INVALID_REQUEST` |

The presentation session created by `start-local.ps1` uses radius `1000 m` and maximum accuracy `250 m`, because the laptop's Wi-Fi positioning fix is only accurate to about 200 m. The test session stays at 100 m/50 m so the geofence boundary is exercised tightly.

No real venue coordinates are stored in the repository or published in this document.

---

## 5. Test data

Fictitious seed only: course `MIU-SEN-301` (“Mobile Application Development”), classrooms at the points above, lecturers `lecturer@classcheck.demo` / `lecturer2@classcheck.demo` / `admin@classcheck.demo`, students `demo.student01`–`demo.student03` with registration numbers `MIU/SE/DEMO001`–`003`. `demo.student03` is deliberately not enrolled. Demo passwords are in `backend/supabase/seed.sql` and are for local use only.

---

## 6. How to reproduce

```powershell
# 0. Offline LAN stack (Docker Desktop must be running; phone on the same Wi-Fi)
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1 -Probe

# 1. Backend (if running the stack manually instead)
cd backend
supabase start
docker start supabase_edge_runtime_classcheck   # if functions return 503
node tests/integration.mjs

# 2. Portal checks and production build
cd ..\lecturer-portal
npm ci
npm run check
npm run build

# 3. Browser end-to-end (production server is started by Playwright)
npx playwright test

# 4. Android unit tests, lint and offline APK
cd ..\android-app
$env:JAVA_HOME = "C:\Program Files\Amazon Corretto\jdk25.0.4_10"
..\..\.tools\gradle-9.5.1\bin\gradle.bat :app:testDebugUnitTest :app:lintDebug :app:assembleDebug --offline
```

Backend overrides: `CLASSCHECK_API_URL`, `CLASSCHECK_ANON_KEY`, `CLASSCHECK_SERVICE_ROLE_KEY`. The built-in fallback keys are the public local-development keys and are only accepted when the target is `localhost`/`127.0.0.1`.

---

## 7. Explicitly not verified

- Camera scanning in dim light and scanner retry behaviour were not instrumented. A real phone check-in was confirmed, but the exact scanner conditions were not recorded.
- Android process death/recreation during identity, location or submission.
- TalkBack/VoiceOver, enlarged text and keyboard-only navigation on Android.
- Real GPS drift, indoor accuracy and permission “don't ask again” on a physical phone.
- A deployed (non-local) Supabase project, HTTPS App Links and custom-domain verification.
- Load, soak and multi-class concurrency beyond the two-request race in `CC2`.
- Receipt-resolution on a lost response (`TC-18`) and browser “location services off”/timeout (`TC-15`).

These are named as gaps rather than claimed as passes.
