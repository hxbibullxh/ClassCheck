# Demonstration and Submission Guide

## 1. Demo setup checklist

Before the presentation:
- Run `powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1` from the package root. It starts Docker/Supabase, detects the LAN IP, rebuilds the portal and APK, pins the classroom to the laptop's Windows location, opens a session and prints the exact URLs (section 11). The phone must be on the same Wi-Fi.
- Keep `scripts/start-presentation.ps1` only as a fallback for a venue without usable Wi-Fi (section 12). It needs internet and temporary tunnels.
- Create at least one lecturer Auth account and two fictitious student roster entries.
- Create one course (e.g. `MIU-SEN-301`) and enrol both test students.
- Configure a classroom using the actual demonstration venue's approved test coordinates or the laptop's Windows location.
- Set a reasonable radius and verify test points inside/outside it.
- Create an open session with enough time remaining and a currently valid QR token.
- Have a second expired/revoked QR ready for a negative test.
- For the web fallback, use `http://127.0.0.1:3000`; Chrome blocks geolocation on plain-HTTP LAN origins.
- Download the APK from the URL printed by the startup script and install that build; grant camera/location only when prompted.
- Confirm login credentials, test data and the APK before class.

## 2. Suggested 6-minute demonstration

| Time | Presenter action | What it demonstrates |
|---|---|---|
| 0:00–0:40 | Explain the attendance problem and ClassCheck goal | Product relevance |
| 0:40–1:30 | Lecturer signs in, selects course/classroom and creates session | Authentication, forms and validation |
| 1:30–2:00 | Display generated QR and explain expiry/refresh | QR token lifecycle |
| 2:00–3:15 | Student scans QR, views session, enters username/registration number, accepts one-time location permission | Android UI, camera, networking and location permission |
| 3:15–4:00 | Show server-confirmed success receipt and lecturer register update | REST/API + PostgreSQL persistence |
| 4:00–5:00 | Try expired QR, duplicate or outside-radius case | Business rule enforcement and error handling |
| 5:00–6:00 | Explain architecture, RLS, data minimisation, tests and limitations | Engineering maturity and course outcomes |

## 3. What to explain during technical questions

- Why Android native: uses camera, location permissions, lifecycle and Compose; directly aligns with course Android/Kotlin pathway.
- Why client-server: client gathers input, backend validates and persists authoritative attendance.
- Why QR expires: reduces reuse and screenshot-sharing window.
- Why GPS is imperfect: indoor signals and device accuracy vary; threshold and lecturer review avoid pretending GPS is exact.
- Why unique constraint: concurrent requests can bypass client-side disable buttons; database guarantees one record.
- Why not background location: unnecessary for attendance and invasive; one foreground fix is sufficient for this use case.
- What remains weak: username/registration pair is not strong identity proof; production needs SSO/OTP.

## 4. MIU-SEN-301 assessment mapping

The lecture note Appendix A requests at least three related screens, validated inputs, persistent storage, one substantial feature, loading/empty/error/offline handling, accessibility/privacy controls, test evidence and a demonstration build. ClassCheck maps as follows:

| Course requirement | ClassCheck evidence |
|---|---|
| Three related screens | Welcome/identity, scan/home, session preview, check-in, result/history; lecturer screens too |
| Input validation | Username, registration number, QR URL, date window, radius and coordinates |
| Persistent storage | PostgreSQL attendance + Room receipt cache + DataStore preferences |
| Substantial feature | QR scanning and location/geofence validation |
| Loading/empty/error/offline | Scanner, location, API and dashboard states |
| Accessibility | Labels, target sizes, contrast, scalable text, focus order |
| Privacy controls | Permission rationale, foreground-only, no raw coordinate retention |
| Testing evidence | Test matrix, automated tests, screenshots/logs from real runs |
| Demonstration build | Android debug APK and web portal |

## 5. Submission folder contents

- Final PRD/report with team/course details.
- Source repository URL and commit/tag.
- Android debug APK.
- Lecturer portal deployment/local run instructions.
- Database migrations and seed instructions.
- Test plan with actual PASS/FAIL/BLOCKED results.
- Genuine screenshots of implemented screens.
- Architecture diagram and ERD.
- Short demo video if requested.
- Individual team contribution statements.

## 6. Academic integrity

Describe only features that were implemented and tested. Label planned or unavailable work as future work. Do not invent user interviews, performance results, screenshots, test passes, team contributions or production deployment. Include real citations to official technical docs used by the team.

---

## 7. Verified local demo setup used in this build

These are the exact steps and values that produced the evidence in `docs/TEST_EVIDENCE.md`.

```powershell
# Terminal 1 — database and functions (Docker Desktop must be running)
cd backend
supabase start
docker start supabase_edge_runtime_classcheck   # only if functions return 503

# Terminal 2 — portal
cd lecturer-portal
npm ci
npm run build
npm run start          # http://127.0.0.1:3000
```

Those steps are for localhost-only development. For the phone demo, run `scripts/start-local.ps1` (section 11). It points the portal at the laptop's LAN API, rewrites the Edge Function QR base to the LAN portal, rebuilds the APK with the current host allow-list, and verifies the endpoints.

Seed data already contains the demo course, classroom, staff and students. To return to a clean, repeatable state:

```powershell
cd backend
supabase db reset
docker start supabase_edge_runtime_classcheck
```

**Demo accounts (fictitious, local only):**

| Role | Sign-in | Password |
|---|---|---|
| Lecturer | `lecturer@classcheck.demo` | `ClassCheck#2026` |
| Second lecturer | `lecturer2@classcheck.demo` | `ClassCheck#2026` |
| Admin | `admin@classcheck.demo` | `ClassCheck#2026` |
| Student roster 1 | `demo.student01` / `MIU/SE/DEMO001` | — (web/Android form) |
| Student roster 2 | `demo.student02` / `MIU/SE/DEMO002` | — |
| Not enrolled | `demo.student03` / `MIU/SE/DEMO003` | — (negative test) |

**Seeded session settings:** course `MIU-SEN-301` (Mobile Application Development), classroom `Lecture Theatre A` at synthetic coordinates `6.000000, 3.000000`, radius `100 m`, maximum accuracy `50 m`, QR lifetime 5 minutes.

The checked-in seed deliberately stays synthetic. For the presentation, `scripts/start-local.ps1` reads the laptop's Windows Location Services fix and updates the live `classrooms` row (default radius `1000 m`, maximum accuracy `250 m`). Pass `-Latitude`, `-Longitude`, `-RadiusM` and `-MaxAccuracyM` for another venue. Never publish a real venue's coordinates in the report.

For classroom demos where venue GPS is unreliable (hotspot networking, cold GPS
fixes), tick **Simulation mode** on the new-session form (ADR-019). Check-in then
skips only the location validations — QR, identity, enrolment and rate limits still
apply — and records a simulated distance of 0 m. Untick the box for a real venue check.

**Current verified demo state:** classroom `88888888-8888-4888-8888-888888888888` was pinned to the laptop's Windows Location Services fix (stored only in the local database, not reproduced here), radius `1000 m`, maximum accuracy `250 m`; the Windows fix reported about `212 m` accuracy. A real phone check-in was recorded on 30 November 2026.

## 8. Verified artifacts

| Artifact | Path |
|---|---|
| Debug APK (offline LAN build, 1 Dec 2026) | `ClassCheck-1.0.0-demo-debug.apk` (root) and `lecturer-portal/public/ClassCheck-demo.apk` |
| APK SHA-256 (offline LAN, 1 Dec 2026) | `B4DD2471BD90A1E57092D39FB34F689EABB4D661DE88508ED0850338652DA708` |
| APK size (offline LAN) | `12,550,450` bytes |
| LAN startup/stop scripts | `scripts/start-local.ps1`, `scripts/stop-local.ps1`, `scripts/locate-windows.ps1` |
| Offline runbook | `docs/OFFLINE_RUNBOOK.md` |
| Backend integration (68/68, 1 Dec 2026) | `docs/test-evidence/backend-integration-2026-12-01.txt` |
| Browser tests (8/8, 1 Dec 2026) | `docs/test-evidence/playwright-e2e-2026-12-01.log` |
| Portal checks (1 Dec 2026) | `docs/test-evidence/portal-checks-2026-12-01.txt` |
| Debug APK (online presentation build, 29 Nov 2026) | historical; host-bound to that run's tunnel |
| APK SHA-256 (online presentation, 29 Nov 2026) | `C5357FB9AE9FBFFDFED5A562F8E0071301AC4582047DEF3B8E01BFE6180E241C` |
| Debug APK (default/emulator build, 23 Nov 2026) | `android-app/app/build/outputs/apk/debug/app-debug.apk` without `-P` properties |
| APK SHA-256 (default/emulator, 23 Nov 2026) | `2A6F46E389E6044F9BAFB30E5744DA2F5718F6FE2606C303E3CD7CADC60E873A` |
| Presentation startup/stop scripts | `scripts/start-presentation.ps1`, `scripts/stop-presentation.ps1` |
| Online APK build log | `docs/test-evidence/android-assemble-online-2026-11-29.log` |
| Public tunnel verification | `docs/test-evidence/presentation-tunnel-2026-11-29.txt` |
| Screenshots | `docs/screenshots/01-sign-in.png` … `08-check-in-success.png` |
| Backend log (67/67, 24 Nov 2026) | `docs/test-evidence/backend-integration-2026-11-24.txt` |
| Portal checks/build | `docs/test-evidence/portal-checks-2026-11-24.txt` |
| Portal checks (29 Nov 2026) | `docs/test-evidence/portal-checks-2026-11-29.txt` |
| Browser tests (8/8, 24 Nov 2026) | `docs/test-evidence/playwright-e2e-2026-11-24.log` |
| Browser tests (8/8, 29 Nov 2026) | `docs/test-evidence/playwright-e2e-2026-11-29.log` |
| Android unit tests | `docs/test-evidence/android-unit-tests-2026-11-23.log` |
| Android lint | `docs/test-evidence/android-lint-2026-11-23.log` |
| APK build | `docs/test-evidence/android-assemble-2026-11-23.log` |
| Security scans | `docs/test-evidence/security-scans-2026-11-23.txt` |

The screenshots were captured from the running local build by `lecturer-portal/scripts/capture-screenshots.mjs`; the QR screenshot belongs to a session that was closed at the end of the capture run.

## 9. Demonstration honesty notes

- A real phone completed a check-in on 30 November 2026 (database receipt at `07:36:43Z` in session `f9125a69-7cd4-4506-92e6-d3b0b653df4a`). That proves the scan → GPS → server path. Camera edge cases, process recreation and screen-reader behaviour were not instrumented; only claim what you demonstrate.
- Browser geolocation in the automated evidence is a Chrome geolocation override at the seated point. It exercises the real API and server geofence, but it is not a GPS accuracy study.
- `TC-15` (location services unavailable/timeout) and `TC-18` (lost-response receipt resolution) are partial. If asked, cite the exact gaps in `docs/TEST_EVIDENCE.md` rather than overstating coverage.
- The backend is local Docker, not a deployed Supabase project. App Links/HTTPS verification is future deployment work. The offline LAN demo has no public URL; the optional tunnel URL is temporary and changes on every restart.

## 10. Submission checklist status

| Item | Status |
|---|---|
| Source repository and run instructions | Complete in this folder and `README.md` |
| Android debug APK | Complete: offline LAN build plus historical default/emulator build; a real phone check-in was confirmed |
| Lecturer portal local run instructions | Complete; `docs/OFFLINE_RUNBOOK.md` covers the LAN path |
| Database migrations and seed/reset instructions | Complete |
| Test plan with actual results | `docs/TEST_EVIDENCE.md`, `docs/test-cases.csv` |
| Genuine screenshots | `docs/screenshots/` |
| Architecture diagram and ERD | `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/UML_AND_OOP.md` |
| Demo run sheet | Sections 2 and 11 above |
| Final academic report | `docs/PROJECT_REPORT.md` — Group 3 names and student IDs, Mewar International University, and 1 December 2026 date filled |
| Individual contribution statements | Not supplied — team responsibility |

---

## 11. Presentation day: offline LAN (recommended)

### One command

Connect the phone to the same Wi-Fi as the laptop, open PowerShell in the package folder, and run:

```powershell
cd "C:\Users\ELITEBOOK 840 TOUCH\Documents\projects\school attendance\ClassCheck_AI_Build_Package"
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
```

The script performs these steps:

1. Starts Docker Desktop and waits for the engine.
2. Starts the local Supabase containers and waits for the API.
3. Reads the laptop's Windows Location Services fix, or reuses `.run/classroom.json`.
4. Pins the live demo classroom to that position.
5. Creates scoped Windows Firewall rules for TCP `3000` and `55321` on the current `/24`.
6. Writes the LAN IP into the portal environment, the Edge Function QR base and the Android host allow-list.
7. Builds the portal and starts `next start` on port `3000`.
8. Rebuilds the APK with Gradle `--offline` and copies it to the portal as `/ClassCheck-demo.apk`.
9. Opens a fresh session, checks the endpoints and writes `.run/CURRENT_DEMO.txt`.

When it finishes it prints the lecturer portal URL, live-session/register URL, student check-in URL, APK download URL, classroom settings and APK SHA-256. Use those exact URLs.

### Options

| Option | Use |
|---|---|
| `-ResetDatabase` | Wipe and reseed the demo database before presenting. Destroys existing sessions and attendance. |
| `-SkipBuild` | Reuse the current portal build. Only safe when the LAN IP has not changed. |
| `-SkipApk` | Skip the Android build. Only safe when the installed APK already targets this LAN IP. |
| `-SkipSession` | Start the stack without opening a session. |
| `-Probe` | Run a server-side check-in as `demo.student02` and print the result. |
| `-RefreshLocation` | Ignore `.run/classroom.json` and read Windows Location Services again. |
| `-Latitude`, `-Longitude` | Pin the classroom to known coordinates. |
| `-RadiusM` | 10–1000 m. Default 1000 for the demo. |
| `-MaxAccuracyM` | 5–250 m. Default 250. |
| `-AllowOnlineBuild` | Let Gradle use the network if the offline cache is incomplete. |
| `-VenueName` | Label for the classroom row. |

Example:

```powershell
# Clean demo with a server-side probe check-in
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1 -ResetDatabase -Probe

# Another venue, wider accuracy tolerance
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1 `
  -Latitude <your-latitude> -Longitude <your-longitude> `
  -RadiusM 1000 -MaxAccuracyM 250 -VenueName "Presentation venue"
```

### One-tap venue anchor (recommended when the laptop is on the phone's hotspot)

The laptop has no GPS; its Windows Location fix is a Wi-Fi estimate that degrades
to region-level accuracy on a phone hotspot. When the laptop is tethered to the
phone, anchor the hall from the phone instead — the phone is on the same spot as
the laptop:

1. Run the script as above (any options; the venue pin is corrected in the next step).
2. On the **phone**, open the portal, sign in as the lecturer, and tap
   **Set hall location** (or go straight to `/venue`).
3. Tap **Use my current location**, confirm the reading is precise (±30 m or
   better), adjust the radius if needed, and tap **Set hall location**.
4. The register and every later check-in now measure distance against that pin.

The page works on the laptop too, but only when the laptop has a good Windows
Location fix. The phone's GPS is the trustworthy source; the reading is stored
once as the hall's pin and audited, never as a student location.

> Note: browser location is blocked on plain-HTTP LAN origins, so use the phone's
> Chrome flag (`chrome://flags` → *Unsafely treat insecure origin as secure* →
> `http://<LAN_IP>:3000`), or run the HTTPS tunnel script for this step, or simply
> tick **Simulation mode** on the new-session form and skip anchoring altogether.

### Phone setup (Android, offline LAN)

1. Connect the phone to the **same Wi-Fi** as the laptop. Turn off mobile data if the phone prefers it.
2. Open the APK download URL printed by the script in Chrome, for example `http://<LAN_IP>:3000/ClassCheck-demo.apk`.
3. Allow Chrome or Files to install unknown apps when prompted, then install. Uninstall an older ClassCheck first.
4. Open ClassCheck, allow **Location** and **Precise Location**, and scan the QR displayed on the laptop.
5. Enter `demo.student01` and `MIU/SE/DEMO001` for the first check-in. Use `demo.student02` for a second phone.

The APK is built for the current LAN host. If you rerun the script after a network change, download and install the new APK it prints; an older APK rejects the new QR host.

### Live presentation sequence

1. Open the lecturer portal and sign in (`lecturer@classcheck.demo` / `ClassCheck#2026`).
2. Open the printed live session, or create one for `MIU-SEN-301` and choose **Create and open now**.
3. Show the QR and explain the 5-minute expiry and refresh.
4. On the phone, scan and check in. Show the server receipt.
5. Refresh the lecturer register and show the student, time, distance and accuracy (no coordinates).
6. Negative case: press **Refresh code**, then reuse the old QR; it must fail with `INVALID_OR_EXPIRED_QR`.
7. Close the session and show that further submissions fail with `SESSION_CLOSED`.

### If something goes wrong

| Symptom | Fix |
|---|---|
| Docker never becomes ready | Open Docker Desktop manually, wait for "Engine running", rerun the script. |
| Edge Functions return 503 | `docker restart supabase_edge_runtime_classcheck`, wait 10 s, retry. |
| Phone gets `ERR_CONNECTION_REFUSED` | Confirm the printed LAN IP, same subnet, and the Windows Firewall prompt. |
| QR says expired | Press **Refresh code** on the session page. Codes last 5 minutes. |
| APK says the link is invalid | You are using an APK from an older run; download the APK URL printed by the current script. |
| `OUTSIDE_RADIUS` | The phone is outside the pin's radius. Re-anchor via the portal's **Set hall location** page, rerun the script with the correct coordinates, or create the next session with **Simulation mode** ticked. |
| `LOW_LOCATION_ACCURACY` | Move near a window or outdoors, or rerun with `-MaxAccuracyM 250`. |
| Portal build fails offline | `node_modules` is missing; run `npm ci` once while online, then rerun. |
| Gradle build fails offline | Gradle cache is incomplete; run once with `-AllowOnlineBuild`, then go back offline. |
| Browser on the phone cannot check in | Chrome blocks geolocation on plain-HTTP LAN origins. Use the Android app. |

### Stop

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\stop-local.ps1
```

Add `-StopDocker` to stop the ClassCheck Supabase containers too. The database volume is preserved.

### Honest limits of this setup

- Both devices must share the laptop's subnet; guest Wi-Fi with client isolation will block the phone.
- The APK is a debug build signed with the local debug key; it is for demonstration only.
- Windows Wi-Fi positioning is roughly 200 m accurate here, so the demo radius is 1 km. A production deployment should use surveyed venue coordinates and a tighter radius.
- Camera edge cases, process recreation, TalkBack and real GPS accuracy still need a physical-device check beyond the confirmed happy-path check-in. Record what you actually see; do not claim untested cases.

---

## 12. Public HTTPS fallback

Use this only if the venue Wi-Fi cannot carry device-to-laptop traffic. It needs internet access and a temporary Cloudflare tunnel.

### One command

```powershell
cd "C:\Users\ELITEBOOK 840 TOUCH\Documents\projects\school attendance\ClassCheck_AI_Build_Package"
powershell -ExecutionPolicy Bypass -File .\scripts\start-presentation.ps1
```

The script performs eight steps:

1. Starts Docker Desktop and waits for the engine.
2. Starts the local Supabase containers and waits for the API.
3. Updates the live demo classroom to the venue coordinates.
4. Stops the previous portal and tunnels.
5. Opens the public API tunnel.
6. Sets `.env.local`, builds and starts the portal.
7. Opens the public portal tunnel, rewrites the QR base, and restarts the Edge runtime.
8. Rebuilds the APK with the current API URL and QR host, copies it to the portal download path, and checks the public endpoints.

When it finishes it prints the lecturer portal URL, the APK download URL, the API URL and the classroom settings. Use those exact URLs.

### Options

| Option | Use |
|---|---|
| `-ResetDatabase` | Wipe and reseed the demo database before presenting. Destroys existing sessions and attendance. |
| `-CreateSession` | Also create a session and print a direct student link. |
| `-Latitude`, `-Longitude` | Set the classroom to the venue's coordinates. |
| `-RadiusM` | 10-1000 m. Default 1000 for the demo. |
| `-MaxAccuracyM` | 5-250 m. Default 100; use 250 if the phone reports poor indoor accuracy. |
| `-VenueName` | Label for the classroom row. |
| `-SkipApk` | Skip the Android build. Not recommended: the existing APK will not accept the new QR host. |

Examples:

```powershell
# Clean demo with a direct student link
powershell -ExecutionPolicy Bypass -File .\scripts\start-presentation.ps1 -ResetDatabase -CreateSession

# Another venue, wider accuracy tolerance (replace the example coordinates)
powershell -ExecutionPolicy Bypass -File .\scripts\start-presentation.ps1 `
  -Latitude 9.0000 -Longitude 7.5000 -RadiusM 500 -MaxAccuracyM 250 `
  -VenueName "Presentation venue"
```

### Phone setup (Android)

1. Connect the phone to the internet (Wi-Fi or mobile data).
2. Open the APK download URL printed by the script in Chrome.
3. Allow Chrome or Files to install unknown apps when prompted, then install.
4. Open ClassCheck, allow location, and scan the QR displayed on the laptop.
5. Enter `demo.student01` and `MIU/SE/DEMO001` for the first check-in. Use `demo.student02` for a second phone.

The APK is built for the current portal host. If you rerun the startup script, download and install the new APK it prints; an older APK will reject the new QR.

If the phone has no Google Play Services, the Code Scanner may not open. Use the phone camera to open the QR link in Chrome and complete the web check-in instead.

### Live presentation sequence

1. Open the lecturer portal and sign in (`lecturer@classcheck.demo` / `ClassCheck#2026`).
2. Create a session for `MIU-SEN-301`, `Lecture Theatre A`, then choose **Create and open now**.
3. Show the QR and explain the 5-minute expiry and refresh.
4. On the phone, scan and check in. Show the server receipt.
5. Refresh the lecturer register and show the student, time, distance and accuracy (no coordinates).
6. Negative case: press **Refresh code**, then reuse the old QR; it must fail with `INVALID_OR_EXPIRED_QR`.
7. Close the session and show that further submissions fail with `SESSION_CLOSED`.

### If something goes wrong

| Symptom | Fix |
|---|---|
| Docker never becomes ready | Open Docker Desktop manually, wait for "Engine running", rerun the script. |
| Edge Functions return 503 | `docker restart supabase_edge_runtime_classcheck`, wait 10 s, retry. The startup script also restarts it after wiring the QR base. |
| QR says expired | Press **Refresh code** on the session page. Codes last 5 minutes. |
| APK says the link is invalid | You are using an APK from an older run; download the APK URL printed by the current script. |
| `OUTSIDE_RADIUS` | The phone is outside the pin's radius. Re-anchor via the portal's **Set hall location** page, rerun the script with the venue's coordinates, or create the next session with **Simulation mode** ticked. |
| `LOW_LOCATION_ACCURACY` | Move near a window or outdoors, or rerun with `-MaxAccuracyM 250`. |
| Tunnel URL stops working | The laptop slept or a process stopped. Rerun the script; URLs and the APK download change. |
| Portal works but the API does not | Check `https://<api-url>/auth/v1/health`; rerun the script if it is not 200. |
| Portal sign-in says the password is wrong after a restart | The portal's `.env.local` is probably still pointed at the previous run's dead API tunnel. The password is not the problem. Rerun `start-presentation.ps1`; it rewrites `.env.local`, rebuilds the portal and starts fresh tunnels. Sign in with `lecturer@classcheck.demo` / `ClassCheck#2026`. |

### Stop

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\stop-presentation.ps1
```

Add `-StopSupabase` to stop the local Supabase containers too. The script does not stop Docker Desktop.

### Honest limits of this setup

- The public URL is a temporary Cloudflare quick tunnel, not a deployment. It changes on every restart.
- The laptop must stay awake, online and plugged in for the whole demo.
- The APK is a debug build signed with the local debug key; it is for demonstration only.
- Camera scanning, process recreation, TalkBack and real GPS accuracy still need a physical-device check. Record what you actually see; do not claim untested cases.
