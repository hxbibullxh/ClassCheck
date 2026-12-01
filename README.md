# ClassCheck — QR attendance with proximity verification

**Course:** MIU-SEN-301 Mobile Application Development  
**Implementation:** Kotlin/Jetpack Compose Android app + Next.js lecturer portal and student web check-in + Supabase PostgreSQL/Auth/Edge Functions.  
**Status:** Working local build, tested against a real local Supabase stack. It runs fully offline over a private LAN with `scripts/start-local.ps1` and a matching Android APK. A temporary public HTTPS demo remains available as an optional fallback with `scripts/start-presentation.ps1`; its URL changes on every restart.

ClassCheck lets a lecturer open a short-lived attendance session and display a QR code. A student scans it in the Android app (or opens the same link in a phone browser), confirms their roster identity, shares one foreground location fix, and receives a server-confirmed receipt only if the session, token, enrolment, timing, accuracy and distance all pass.

---

## 1. What is implemented

| Area | Status |
|---|---|
| Supabase schema, constraints, RLS, seed data, audit log | Complete and migrated locally |
| Eight Edge Functions (create, open, close, refresh, preview, check-in, register, CSV) | Complete |
| Lecturer portal: auth, dashboard, create session, live QR, register, CSV | Complete |
| Student web check-in with one-shot geolocation | Complete |
| Android app: identity, scanner, preview, check-in, receipt/history, privacy | Complete; APK built |
| Automated tests | Backend 68/68, portal 23/23 + 8 browser tests, Android 23/23 |
| Android lint | 0 errors, 21 non-blocking warnings |
| Physical-device testing | Check-in confirmed on a real phone on 30 Nov 2026; camera/process-death/screen-reader cases are not instrumented |

Full results and gaps: [`docs/TEST_EVIDENCE.md`](docs/TEST_EVIDENCE.md).

## 2. Repository layout

```
backend/            Supabase config, migrations, seed, Edge Functions, integration tests
lecturer-portal/    Next.js App Router portal + /check-in web fallback + Playwright tests
android-app/        Kotlin/Compose app (MVVM, Room, DataStore, Retrofit, Code Scanner)
docs/               PRD, architecture, API, database, security, test evidence, screenshots
```

## 3. Run the backend locally (Docker, offline)

Requirements: Docker Desktop, Supabase CLI, Node.js 20+.

```powershell
cd backend
supabase start
```

The local stack is configured for this project on non-default ports so it does not collide with other local Supabase projects:

- API/Kong: `http://127.0.0.1:55321`
- PostgreSQL: `127.0.0.1:55322`
- Studio/SMTP/analytics/realtime/storage are disabled in `supabase/config.toml`.

If the Edge Functions return `503` or `name resolution failed` after `supabase start`, the edge-runtime container did not come up. Start it explicitly:

```powershell
docker start supabase_edge_runtime_classcheck
```

Apply schema and demo data (first run, or to reset everything):

```powershell
# from backend/
supabase db reset
# if the reset stopped the functions container:
docker start supabase_edge_runtime_classcheck
```

The schema lives in `backend/supabase/migrations/`; demo data and Auth users in `backend/supabase/seed.sql`.

Verify the backend with real HTTP calls:

```powershell
node tests/integration.mjs
```

All 68 checks must pass. The script defaults to the local API and only accepts the public local-development keys when the target is localhost; set `CLASSCHECK_API_URL`, `CLASSCHECK_ANON_KEY` and `CLASSCHECK_SERVICE_ROLE_KEY` for another environment. It reads the demo classroom's current centre from the database, so moving the demo venue does not invalidate the geofence tests.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Lecturer | `lecturer@classcheck.demo` | `ClassCheck#2026` |
| Lecturer 2 | `lecturer2@classcheck.demo` | `ClassCheck#2026` |
| Admin | `admin@classcheck.demo` | `ClassCheck#2026` |
| Students | `student01@classcheck.demo` … | `Student#2026` |

Student roster identity used in the app/web form: `demo.student01` / `MIU/SE/DEMO001`, `demo.student02` / `MIU/SE/DEMO002`. `demo.student03` exists but is deliberately **not enrolled**, for the negative test. These are fictitious local accounts only.

## 4. Run the lecturer portal

Requirements: Node.js 20+.

```powershell
cd lecturer-portal
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
# then edit .env.local for the local stack values below
npm run dev                          # http://localhost:3000
```

`.env.local` for the local stack:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<local anon key printed by supabase start>
NEXT_PUBLIC_CLASSCHECK_BASE_URL=http://localhost:3000
NEXT_PUBLIC_CLASSCHECK_DEMO=true
```

`NEXT_PUBLIC_CLASSCHECK_DEMO=true` only controls whether demo-account help is displayed. `NEXT_PUBLIC_CLASSCHECK_BASE_URL` is retained for compatibility but is not used to build QR links: the Edge Function builds them from `CLASSCHECK_QR_BASE_URL`, falling back to the URL in `backend/supabase/functions/_shared/qr.ts`. Both `start-local.ps1` and `start-presentation.ps1` rewrite that fallback for their own address.

Verify the portal:

```powershell
npm run check     # typecheck + ESLint + Vitest
npm run build
npx playwright test
```

Playwright uses the installed Google Chrome (`channel: "chrome"`), starts `next start` itself, and talks to the real local Supabase stack. It serves the QR image from a short-lived httpOnly cookie, so the raw token is not placed in page HTML or client storage.

## 5. Build and install the Android app

Requirements: JDK 21+ (JDK 25 was used), Android SDK 35 with build-tools 35.0.0, Gradle 8.13+/9.x.

```powershell
cd android-app
$env:JAVA_HOME = "C:\Program Files\Amazon Corretto\jdk25.0.4_10"
$env:ANDROID_HOME = "C:\path\to\android-sdk"
gradle :app:testDebugUnitTest :app:lintDebug :app:assembleDebug
```

Output: `android-app/app/build/outputs/apk/debug/app-debug.apk` (also copied to the repository root as `ClassCheck-1.0.0-demo-debug.apk`).

The debug build targets the emulator host API by default: `http://10.0.2.2:55321`. For a physical phone, `scripts/start-local.ps1` builds the APK for the laptop's LAN address and copies it to the portal as `/ClassCheck-demo.apk`. `scripts/start-presentation.ps1` does the same against temporary public tunnel hosts. Either way the APK is tied to the current hosts, so download the APK printed by the latest script run. Details: [`android-app/README.md`](android-app/README.md).

### Presentation day: offline LAN demo (recommended)

This is the path used for the verified demo. The laptop is the server; the phone joins the same Wi-Fi. No internet or tunnel is required once dependencies and Docker images are cached.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
```

The script starts Docker and the local Supabase stack, detects the LAN IP, rewrites the portal environment, QR base and Android allow-list, rebuilds the portal and APK (Gradle in `--offline` mode), pins the demo classroom to the laptop's Windows location, opens a session and verifies the endpoints. Add `-Probe` to run a server-side check-in, `-ResetDatabase` for a clean demo, or `-SkipBuild -SkipApk` only when the LAN IP has not changed.

Stop it with `.\scripts\stop-local.ps1`; add `-StopDocker` to stop the ClassCheck containers too. Full instructions and troubleshooting: [`docs/OFFLINE_RUNBOOK.md`](docs/OFFLINE_RUNBOOK.md).

### Presentation day: public HTTPS fallback

For a phone demo over the internet, do not expose `npm run dev` on localhost. From the package root run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-presentation.ps1
```

The script starts Docker and the local Supabase stack, opens temporary Cloudflare tunnels, rebuilds the portal and APK against those URLs, checks the public endpoints, and prints the lecturer URL, APK download URL and classroom settings. Add `-CreateSession` for a direct student link or `-ResetDatabase` for a clean demo. Stop with `.\scripts\stop-presentation.ps1`.

The public URL and the matching APK change on every restart. Install the APK printed by the latest run; an older APK rejects the new QR host. Full run sheet, phone steps and troubleshooting: [`docs/DEMO_AND_SUBMISSION.md`](docs/DEMO_AND_SUBMISSION.md), section 11.

## 6. Suggested demo flow

The fastest path is `scripts/start-local.ps1` (section 5). It opens a session and prints the live register URL. Then:

1. Sign in at the printed portal URL as `lecturer@classcheck.demo` / `ClassCheck#2026`.
2. Open the printed live-session page. It shows the QR, countdown, register, refresh and close controls.
3. On the phone, open the printed APK URL, install the app and scan the QR.
4. Enter `demo.student01` / `MIU/SE/DEMO001`, allow **Precise** location, and tap check-in.
5. Show the receipt, then the lecturer register refresh with distance and accuracy (no coordinates).
6. Negative cases: press **Refresh code** and reuse the old QR; try `demo.student03` (not enrolled); close the session and submit again; move outside the radius.

To create a session manually instead, use `MIU-SEN-301`, the demo classroom, radius 100–1000 m and accuracy 250 m. A tighter radius is more impressive but less tolerant of indoor GPS error.

Screenshots from a real local run are in [`docs/screenshots/`](docs/screenshots/). The run sheet and assessment mapping are in [`docs/DEMO_AND_SUBMISSION.md`](docs/DEMO_AND_SUBMISSION.md).

## 7. Security and privacy guarantees in this build

- QR tokens: 32 random bytes (43-character base64url), SHA-256 hash stored; raw token returned only to the creating lecturer and held in a short-lived httpOnly cookie in the portal.
- Unique `(session_id, student_id)` database constraint; duplicate and concurrent submissions cannot create a second row.
- Server decides attendance; clients never send `present`, distance or radius decisions.
- No raw latitude/longitude columns; only rounded distance, accuracy and capture time are retained.
- One foreground location fix; no background location permission in the merged APK manifest.
- RLS on client-exposed tables; service-role key used only inside Edge Functions and the local integration harness.
- No privileged key in the APK, production web bundle or client source (scanned).

## 8. Known limitations

- Roster matching (username + registration number) is prototype identity, not strong authentication. Production needs university SSO/OTP.
- Camera scanning, process recreation, screen-reader behaviour and real GPS accuracy were not instrumented. A real phone completed a check-in on 30 November 2026, which proves the scan → GPS → server path; the remaining device-only cases are listed as blocked in `docs/TEST_EVIDENCE.md`.
- Local Docker/Supabase only. App Links/HTTPS domain verification is intentionally not configured.
- Browser geolocation is blocked by Chrome on plain-HTTP LAN origins. The offline demo uses the Android app, which uses native GPS; the web form remains usable on `localhost` or HTTPS.
- Two P0 cases are partially verified: location-services-off/timeout end-to-end (`TC-15`) and lost-response receipt resolution (`TC-18`). Details in `docs/TEST_EVIDENCE.md`.

## 9. Evidence

- [`docs/TEST_EVIDENCE.md`](docs/TEST_EVIDENCE.md) — environment, commands, per-test-case PASS/PARTIAL/BLOCKED traceability.
- [`docs/OFFLINE_RUNBOOK.md`](docs/OFFLINE_RUNBOOK.md) — LAN presentation setup, phone steps and troubleshooting.
- [`docs/UML_AND_OOP.md`](docs/UML_AND_OOP.md) — use case, class, sequence, activity, state, component, deployment, package and ER diagrams; methods; OOP concepts.
- [`docs/SDLC_AND_LIFECYCLE.md`](docs/SDLC_AND_LIFECYCLE.md) — SDLC phases, risks, quality attributes and lifecycle management.
- [`docs/PROJECT_REPORT.md`](docs/PROJECT_REPORT.md) — final report draft with a submission checklist.
- [`docs/test-cases.csv`](docs/test-cases.csv) — filled test matrix.
- `docs/test-evidence/` — raw logs from the runs.
- [`docs/test-evidence/security-scans-2026-11-23.txt`](docs/test-evidence/security-scans-2026-11-23.txt) — APK permission and secret scans.
- [`docs/screenshots/`](docs/screenshots/) — real screenshots of the local build.

## 10. Original build package

This folder began as an implementation handoff. The product baseline, architecture, database, API contract, UI specification, security model, test plan and demo guide remain in `docs/`. Read `AGENTS.md` before changing behaviour; security rules take precedence if documents conflict.
