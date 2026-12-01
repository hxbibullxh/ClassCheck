# ClassCheck — Software Development Life Cycle and Lifecycle Management

**Project:** ClassCheck — QR-Based Smart Attendance with Proximity Verification  
**Course:** MIU-SEN-301 Mobile Application Development  
**Document date:** 1 December 2026

---

## 1. Chosen SDLC model

ClassCheck used an **iterative and incremental SDLC with security gates**. Each increment produced a runnable vertical slice:

1. Database + authentication foundation.
2. Lecturer session and QR lifecycle.
3. Student check-in and geofence.
4. Android client and local receipt cache.
5. Lecturer register, CSV export and audit.
6. Offline LAN packaging and presentation hardening.
7. Academic documentation and repository publication.

A pure waterfall would have delayed the riskiest questions (QR replay, GPS accuracy, duplicate submissions, phone/browser geolocation differences) until late. A pure prototype-first approach would have produced screens without a trustworthy attendance authority. The iterative model allowed each increment to be tested over real HTTP against the real database.

### Why this model fits the project

| Project characteristic | Consequence |
|---|---|
| Security-sensitive attendance decision | Every increment needed server-side validation and negative tests, not only UI work. |
| Mobile + web + backend | Each surface could be built and verified independently, then integrated. |
| GPS and camera uncertainty | The team could test the server geofence without a physical device, then verify the device path separately. |
| Course deadline | Working increments were always demonstrable. |
| Requirements evolved during the demo | LAN-only mode replaced public tunnels without rewriting the core. |

---

## 2. SDLC phases

### 2.1 Requirements analysis

**Inputs:** course brief, attendance problem statement, privacy constraints, demo constraints.

**Outputs:**

- `docs/PRD.md` — product scope, personas, user stories, acceptance criteria.
- `docs/SECURITY_PRIVACY.md` — location minimisation, token handling, role boundaries.
- `docs/TEST_PLAN.md` and `docs/test-cases.csv` — acceptance and negative cases.
- `docs/DECISIONS.md` — architecture decision records.

**Key requirements elicited:**

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Lecturer creates a time-boxed session for an owned course. | P0 |
| FR-02 | Session displays a short-lived QR. | P0 |
| FR-03 | Student scans the QR and confirms roster identity. | P0 |
| FR-04 | Student shares one foreground location fix. | P0 |
| FR-05 | Server validates token, session, enrolment, accuracy, age and distance. | P0 |
| FR-06 | Duplicate submissions produce one attendance row. | P0 |
| FR-07 | Lecturer sees a live register and exports CSV. | P0 |
| FR-08 | Session can be refreshed and closed. | P0 |
| FR-09 | No raw coordinates or background tracking. | P0 |
| FR-10 | Demo runs on the laptop and phone over local Wi-Fi without internet. | P0 (later increment) |

**Non-functional requirements:**

- Stable error codes and no internal leakage.
- Accessible keyboard/screen-reader UI and non-colour-only status.
- 5-minute QR lifetime; 10–1000 m radius; 5–250 m accuracy.
- Local demo startup under a reasonable presentation window.
- No privileged key in the APK or browser bundle.

### 2.2 Analysis and design

**Outputs:**

- `docs/ARCHITECTURE.md` — component boundaries.
- `docs/DATABASE.md` and SQL migrations — relational model, constraints, RLS.
- `docs/API_CONTRACT.md` — request/response envelopes and error codes.
- `docs/UI_UX_SPEC.md` — screen states and interaction.
- `docs/UML_AND_OOP.md` — use case, class, sequence, activity, state, component, deployment, package and ER diagrams.

**Design decisions:**

1. **Server is the attendance authority.** The client never sends `present`, distance or radius.
2. **PostgreSQL constraints are part of the design.** The unique `(session_id, student_id)` constraint is the final duplicate guard; application checks are not enough.
3. **Raw QR tokens are never stored.** Only SHA-256 hashes are persisted.
4. **Location is reduced at the boundary.** Attendance stores distance, accuracy and capture time, not coordinates.
5. **Two clients, one API.** Android and web use the same `check-in` function.
6. **Offline demo is a deployment mode, not a separate product.** The same portal/API/APK are re-pointed at the LAN IP.

### 2.3 Implementation

**Backend:**

- Two SQL migrations: base schema and hardening (RPCs, grants, revokes, RLS).
- Eight Edge Functions with shared HTTP, validation, QR, register and Supabase helpers.
- Seed data for six Auth users, two courses, two classrooms, enrolments and demo sessions.

**Android:**

- Kotlin + Jetpack Compose, Navigation, MVVM, StateFlow.
- Retrofit/OkHttp API client with typed envelope and `AppError`.
- Room for server-confirmed receipts; DataStore for identity.
- Fused Location Provider with one-shot high-accuracy capture.
- Code Scanner for QR; strict `CheckInLinkParser`.

**Portal:**

- Next.js App Router, server components, server-side staff guard.
- Route handlers proxy privileged session actions with the staff JWT.
- QR generated server-side and delivered as a short-lived httpOnly cookie; the raw token is not placed in page HTML.
- Accessible check-in flow and lecturer live panel.

**Tooling:**

- TypeScript strict mode, ESLint, Vitest, Playwright.
- Gradle unit tests and lint.
- PowerShell startup/stop scripts for LAN and public modes.

### 2.4 Testing

**Test levels:**

| Level | What it proves | Evidence |
|---|---|---|
| Static | Type safety, lint, Kotlin compile | `npm run check`, Gradle build |
| Unit | Parsers, validation, formatting, error mapping | Vitest 23/23; Android 23/23 |
| Integration | Real HTTP against real Postgres/Edge Functions | Backend 68/68 |
| End-to-end | Real Chrome + real backend + real check-in | Playwright 8/8 |
| Security | RLS, token hashing, no coordinates, no background permission | `L1`–`L6`, `Q8`, `H1`–`H4`, APK scan |
| Deployment | LAN startup, APK build, endpoint checks | `start-local.ps1` full run, offline Gradle, `-Probe` 201 |
| Manual | Physical phone camera/GPS/lifecycle | User-confirmed 30 Nov 2026; device-only cases remain `[!]` |

**Defect examples found by testing:**

- The portal bundle was initially built for an old LAN IP when `-SkipBuild` was used; the runbook now requires a full rebuild after a network change.
- The integration suite hardcoded the original classroom coordinates; it now reads the live classroom centre, so moving the demo venue does not create false failures.
- PowerShell 5.1 reported a null exit code for `Start-Process` on Gradle; the runner now invokes the build directly and checks `$LASTEXITCODE`.
- Docker Desktop being stopped produced a terminating native-stderr error; the runner now detects Docker safely and starts it.

### 2.5 Deployment

**Offline LAN deployment** (the presentation path):

- Laptop runs Docker, Supabase, Edge Functions and Next.js.
- Phone installs the LAN APK and uses native GPS.
- QR links use the laptop's private IP.
- Windows Firewall rules are scoped to the local `/24`.
- No Cloudflare tunnel is required.

**Public HTTPS deployment** (not the current demo path):

- Portal and API behind HTTPS.
- Android App Links/domain verification.
- Cloud database and secrets in a managed store.
- Rate limiting and monitoring at the edge.

### 2.6 Maintenance

Planned maintenance activities:

- Rotate demo credentials and reseed data each semester.
- Rebuild the APK when the LAN IP or API host changes.
- Keep Gradle, Node, Supabase CLI and Android SDK current.
- Re-run the full test matrix after dependency upgrades.
- Review RLS policies whenever a new table or role is added.
- Replace prototype roster identity with university SSO/OTP before production.

---

## 3. Work breakdown and artefacts

| Phase | Main artefacts | Exit criterion |
|---|---|---|
| Inception | PRD, risk list, decision log | Scope agreed; P0 cases identified |
| Elaboration | Architecture, ER model, API contract, UI spec | Interfaces and invariants reviewed |
| Construction 1 | Migrations, seed, auth, RLS | Local stack healthy; role tests pass |
| Construction 2 | Session/QR functions, lecturer portal | Create/open/refresh/close/export pass |
| Construction 3 | Check-in function, geofence, duplicates | Backend check-in suite passes |
| Construction 4 | Android app, Room, location, scanner | APK builds; unit tests pass |
| Construction 5 | Offline LAN runner, APK host allow-list | Full LAN run + `-Probe` 201 |
| Verification | Integration, Playwright, lint, security scans | All automated suites pass |
| Documentation | UML/OOP, SDLC, report, runbook | Documents match code and evidence |
| Release | Git repository, bundle, push instructions | Clean tree; no secrets |

---

## 4. Requirements traceability

| Requirement | Design | Implementation | Test |
|---|---|---|---|
| FR-01 Create session | `ClassSession`, `create-session` | `create-session/index.ts` | `A4`, Playwright lecturer |
| FR-02 Short-lived QR | `QrToken`, `QrService` | `_shared/qr.ts` | `A5`, `Q4`–`Q9` |
| FR-03 Identity + scan | `CheckInLinkParser`, `CheckInViewModel` | Android + web check-in | `C9`–`C11`, parser tests |
| FR-04 One location fix | `LocationCapture` | Fused Location | `C1`, Playwright happy path |
| FR-05 Server validation | `check-in` | `check-in/index.ts` | `C4`–`C8`, `C12` |
| FR-06 One row | Unique constraint + RPC | `0002_hardening.sql` | `C3`, `CC2`, `CC3` |
| FR-07 Register/CSV | `register.ts`, route handlers | `get-session-register`, `export-session-csv` | `R1`–`R8` |
| FR-08 Refresh/close | `QrService`, `close-session` | Edge Functions + panel | `Q4`–`Q9`, `W3`–`W5` |
| FR-09 Privacy | Schema + RLS | No lat/lon columns; no background permission | `H1`, `H2`, APK scan |
| FR-10 Offline LAN | `start-local.ps1` | LAN env + APK host allow-list | Full startup + `-Probe` |

---

## 5. Risk management

| Risk | Likelihood | Impact | Mitigation | Residual |
|---|---|---|---|---|
| QR replay or screenshot sharing | Medium | High | 5-minute TTL, rotation, revocation, unique token, rate limit | A screenshot can still be used inside the window by a remote person; geofence mitigates but does not eliminate collusion. |
| GPS spoofing | Low–medium | High | Accuracy/age checks, server distance, short window | A determined student can mock GPS; production needs device attestation. |
| Weak roster identity | High | Medium | Username + registration pair, generic errors | Prototype only; production needs SSO/OTP. |
| Duplicate/concurrent submissions | Medium | High | Unique constraint + transaction RPC | Verified with concurrent test. |
| LAN IP changes | High | Medium | Auto-detect + rebuild portal/APK; runbook | Requires reinstall of APK after IP change. |
| Laptop has no GPS | High | Medium | Windows Wi-Fi location + 1 km radius | 200 m accuracy may be insufficient in dense venues; manual coordinates fallback. |
| Docker/stack not running | Medium | High | Startup script auto-starts Docker and containers | First setup still needs internet. |
| Browser geolocation on HTTP | High | Medium | Android app for the demo; `/locate` diagnostic page | Web fallback is localhost/HTTPS only. |
| Token leakage in logs/screenshots | Medium | High | Hash at rest; no raw token in HTML; runbook warns | Operator must avoid sharing the printed student link publicly. |
| Dependency drift | Medium | Medium | Lockfiles, pinned versions, offline caches | Rebuild/test each semester. |

---

## 6. Quality attributes

| Attribute | Design response | Evidence |
|---|---|---|
| **Security** | Server authority, hashed tokens, RLS, scoped grants, no service key client-side | `Q8`, `A1`–`A8`, `L1`–`L6` |
| **Privacy** | No coordinates, no background location, minimal preview/register | `H1`–`H4`, `R3` |
| **Reliability** | Unique constraints, idempotency key, transactional RPCs | `C3`, `CC2`, `CC3` |
| **Usability** | Clear error copy, progress states, countdown, retry | Playwright 8/8 |
| **Accessibility** | Semantic headings, labels, focus styles, non-colour status | UI review; device screen-reader case remains `[!]` |
| **Portability** | Android + web clients; Docker-based backend | Builds on Windows; stack is containerised |
| **Maintainability** | Shared modules, typed contracts, ADRs, tests | Source structure + docs |
| **Testability** | Real HTTP integration, dependency injection, fakeable clock in tests | 68/68 + 8/8 |
| **Operability** | One-command LAN startup, run sheet, stop script | Verified full run |

---

## 7. Lifecycle management

### 7.1 Development lifecycle

- Feature branches and focused commits (`feat:`, `fix:`, `test:`, `docs:`).
- No direct commits of secrets or generated build outputs.
- Each change updates the relevant test and, when material, the decision log.
- A change is "done" only when the narrow test and the broader suite pass.

### 7.2 Session lifecycle

`draft → open → closed`, with refresh allowed only while open. A session cannot be reopened after closing; the lecturer creates a new one. This prevents accidental resurrection of an old attendance window.

### 7.3 QR lifecycle

Issue → active → (refresh | close | expiry) → invalid. Only the hash is stored. Refresh is atomic: the old token is revoked and the new one inserted in the same database function.

### 7.4 Attendance lifecycle

Capture → validate → insert → receipt → local cache. The database is the source of truth; the Room cache is a convenience and can be cleared without losing attendance.

### 7.5 App process lifecycle

Navigation arguments reconstruct the check-in screen after process death. The ViewModel reloads the preview. The app never assumes an unconfirmed submission succeeded; it waits for the server receipt.

### 7.6 Data lifecycle

- Demo data is disposable and can be reset with `-ResetDatabase`.
- Attendance rows retain only distance, accuracy and capture time.
- Audit logs retain session actions for accountability.
- Rate-limit rows are short-lived counters.
- No raw coordinates or raw QR tokens are retained.

### 7.7 Deployment lifecycle

- **Offline demo:** start-local → test → stop-local. Docker can stay warm between runs.
- **Public demo:** start-presentation builds tunnel-specific portal/APK; URLs change on restart.
- **Production (future):** managed Supabase, HTTPS portal, Android App Links, secret manager, monitoring and backups.

---

## 8. Ethics and privacy considerations

1. **Data minimisation:** the system does not need a location history to answer "was the student in the room?" It stores only the computed distance and accuracy.
2. **Consent and purpose:** location is requested once, at the moment of check-in, with an explanation before the permission prompt.
3. **Power asymmetry:** attendance can affect grades; the system provides a lecturer review/override path in the product backlog rather than silently punishing GPS failure.
4. **False negatives:** indoor GPS can be poor. The 250 m accuracy ceiling and 1 km demo radius are deliberate mitigations; a production deployment should add a reviewed exception flow.
5. **Identity:** username + registration number is not strong authentication. The report must state this limitation honestly.
6. **Surveillance:** no background tracking, no continuous updates, no coordinate retention.

---

## 9. Limitations and future work

| Limitation | Consequence | Future work |
|---|---|---|
| Roster identity, not SSO | A student who knows another student's pair could impersonate them | University SSO/OTP; device binding |
| GPS can be spoofed | Geofence is evidence, not proof | Play Integrity/device attestation; Bluetooth/Wi-Fi proximity |
| Browser geolocation needs HTTPS/localhost | Web fallback fails on plain-HTTP LAN | Local TLS certificate or app-only demo |
| No physical-device test lab | Camera/process-death/screen-reader paths are partially verified | Instrumented tests + device matrix |
| No production deployment | Demo is local only | Managed Supabase, HTTPS, App Links, monitoring |
| No lecturer override UI | GPS failures need manual handling | Audited override with reason |
| No push/live websocket | Register polls every 15 s | Realtime subscription or SSE |

---

## 10. Conclusion

The SDLC produced a working, testable vertical slice rather than a mock-up: a relational attendance authority, a short-lived hashed QR protocol, a server-side geofence, a native Android client and a lecturer portal. The offline LAN increment made the project demonstrable without public infrastructure, and the test evidence is tied to real HTTP calls, a real database and a real browser. The remaining limitations are stated explicitly rather than hidden, which is the correct baseline for an academic submission and for any future production hardening.
