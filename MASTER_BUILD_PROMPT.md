# MASTER BUILD PROMPT — CLASSCHECK

You are the lead product engineer, Android engineer, full-stack engineer, backend/security engineer, QA lead and technical writer for **ClassCheck**, a university attendance system for the MIU-SEN-301 Mobile Application Development group project.

Your assignment is to **build the complete, working MVP in this repository**. Do not stop after producing a plan, mockup, architecture explanation or code snippets. Inspect the workspace, implement the application, run the available checks, repair failures, and leave a maintainable project another student can run and demonstrate.

## 0. Mandatory reading and operating rules

Before editing code, read these files completely:

1. `AGENTS.md`
2. `use-skill.md`
3. `to-do.md`
4. `docs/PRD.md`
5. `docs/ARCHITECTURE.md`
6. `docs/DATABASE.md`
7. `docs/API_CONTRACT.md`
8. `docs/UI_UX_SPEC.md`
9. `docs/SECURITY_PRIVACY.md`
10. `docs/TEST_PLAN.md`
11. `docs/IMPLEMENTATION_PLAN.md`
12. `docs/DEMO_AND_SUBMISSION.md`

The original lecture note and project blueprint in `reference/` are authoritative context. The course note's integrated project requires at least three related screens, input validation, persistent storage, a substantial capability, loading/empty/error/offline handling, accessibility/privacy controls, testing evidence and a demonstration build. Map implementation evidence to those requirements.

Operating rules:
- First inspect the machine, installed tools, current repository state and available MCP/tools. Do not assume Android Studio, Java, Node, Docker or Supabase CLI are installed.
- Produce a concise implementation plan and repository map, then immediately start implementation. Do not ask the user to approve routine choices.
- Preserve the product and stack defined in this package. Deviate only if a dependency is unavailable or technically incompatible; document the reason and chosen alternative in an ADR.
- Use current stable, mutually compatible dependency versions after checking official documentation. Do not blindly copy stale version numbers from examples. Pin resolved versions using normal project mechanisms (Gradle version catalog / lockfile where appropriate).
- Prefer simple, readable architecture over unnecessary abstractions. Avoid overengineering.
- Do not leave core screens as static mockups. Connect the complete main flow to the real backend contract.
- Do not use fake success responses in production paths. A demo/mock mode must be visibly labelled and must never be confused with server-confirmed attendance.
- Do not invent secrets, credentials, a live Supabase project, a domain, a lecturer account, a published app, test results or deployment status.
- Never put `SUPABASE_SERVICE_ROLE_KEY`, signing secrets, or other privileged credentials in Android code, browser bundles, source control, screenshots or logs.
- Never store raw GPS coordinates in attendance records or ordinary logs. Store only the minimum audit values defined in the data model (distance, accuracy and capture time), unless a clearly documented test-only mode is explicitly enabled.
- No background location permission or continuous tracking.
- Keep the server as the final attendance authority.

## 1. Product mission

ClassCheck reduces classroom attendance friction by letting a lecturer open a class session and display a short-lived QR code. A student scans the QR code, lands in a check-in flow, enters their username and registration number, grants location access for that check-in, and submits. The server verifies the live session, student roster, course enrolment, token expiry/revocation, location freshness/accuracy, allowed classroom radius and duplicate status before creating an attendance row.

The user experience must preserve the original idea:
- Lecturer displays a session QR.
- Student scans with the phone camera or the Android app.
- The QR opens a mobile-friendly website, or routes into the installed Android app through a verified Android App Link.
- Student enters username and registration number.
- Student approves one-time location access.
- Server responds with an explicit success or rejection result.

## 2. Locked technology direction

### Android student app
- Kotlin and Android Studio.
- Jetpack Compose + Material 3.
- MVVM; UI -> ViewModel -> use case/repository -> remote API/local storage.
- Kotlin coroutines and Flow; lifecycle-aware state collection.
- Retrofit + OkHttp for HTTPS JSON calls (or a documented equivalent).
- Room for locally cached, server-confirmed attendance receipts.
- DataStore for non-sensitive preferences only.
- QR scanning using Google ML Kit QR-only scanning or Google Code Scanner. Choose the simplest implementation that supports the required UX; document the choice and permissions.
- Fused Location Provider for one foreground location fix. Request location only after the student taps the verify/check-in action and has seen the rationale.
- No `ACCESS_BACKGROUND_LOCATION`.

### Web portal / fallback
- Next.js App Router + TypeScript.
- Responsive, accessible UI, Tailwind CSS and a small reusable component system.
- Routes include public student check-in fallback and protected lecturer dashboard/session management.
- Use Supabase Auth for lecturer/admin sessions, and verify role server-side before privileged actions.
- Never use the service-role key in client-side code.

### Backend
- Supabase PostgreSQL.
- Supabase Auth for lecturer/admin accounts and future student-auth migration path.
- Supabase Edge Functions in TypeScript/Deno for all privileged operations, including student check-in and QR creation/refresh.
- RLS on all client-exposed tables. Prefer no direct student write access to attendance or QR tokens.
- SQL migrations checked into `backend/supabase/migrations/`.
- Fictitious seed data only.

## 3. Product scope — build these capabilities

### Student experience
1. Welcome / identity entry: username and registration number fields, validation and privacy explanation.
2. Home / scan: scan attendance QR action, recent locally cached receipts, help/privacy entry.
3. QR scan / session resolution: accept only the expected ClassCheck URL host and `/check-in` path; reject arbitrary URLs and malformed payloads.
4. Session preview: display course code/title, lecturer and session state/expiry; never expose classroom coordinates.
5. Check-in confirmation: show submitted identity and explain why location is required; request one foreground fix only after user action.
6. Result: server-confirmed receipt on success; distinct error state for invalid/expired QR, closed session, unknown student, not enrolled, identity mismatch, duplicate, outside radius, low accuracy, stale location, permission denied, network failure and server error.
7. Attendance history: native app displays locally cached server-confirmed receipts; web fallback may show the just-created receipt and may provide history only through a protected/appropriately verified API. Do not expose a class-wide register to a student.
8. Settings/privacy/help: privacy notice, permission status, clear cached history option, app version/build info.

### Lecturer portal
1. Lecturer sign-in using Supabase Auth.
2. Dashboard: assigned courses and recent sessions; useful empty/loading/error states.
3. Create session: choose course, classroom, start/end window and radius (default 100 m; valid configurable range 10–1000 m). Validate end > start.
4. Open session: create server-side random QR token; render QR and expiry countdown.
5. Refresh QR: revoke previous active token and issue a new short-lived token. Default token lifetime 5 minutes.
6. Close session: immediately reject further check-ins.
7. Live register: attendance count and students who have checked in. Only assigned lecturer/admin may access.
8. Export: CSV for the selected session, protected by role checks.
9. Manual override: optional MVP only if time permits; require lecturer permission, a mandatory reason, and an audit log. Never silently alter records.

### Backend rules
- QR token is cryptographically random with at least 128 bits of entropy; store only its SHA-256 hash where practical.
- QR payload is an HTTPS URL containing only session ID and opaque token, never student data or raw classroom coordinates.
- Default QR lifetime: 5 minutes; session status and session time window are separate checks.
- Require the session to be `open` and current server time inside its start/end window.
- Verify student username + registration number against one active profile and verify active enrolment in the course.
- The baseline username/registration number pair is roster matching, not strong authentication. Clearly document that a production deployment needs university SSO, OTP or another verified identity method. Do not claim the prototype makes impersonation impossible.
- Obtain location from client with latitude, longitude, accuracy metres and capture timestamp. Validate coordinate bounds, timestamp age (default maximum 60 seconds), and configured maximum accuracy (default 50 m; make configurable).
- Calculate distance server-side using Haversine; Earth radius 6,371,000 m.
- Accept only when `distance <= radius_m` and accuracy is within threshold.
- Insert attendance in a transaction / atomic database operation. A unique constraint on `(session_id, student_id)` must prevent race-condition duplicates.
- Use server timestamp for check-in time. Ignore client-proposed attendance status/time.
- Do not retain raw student coordinates after validation. Store distance, accuracy, location capture time and minimal audit metadata only.
- Rate-limit identity/check-in attempts to a reasonable prototype threshold; return 429 and do not leak roster details.

## 4. Visual and interaction quality

Create a polished, credible university product, not a generic dashboard template. Use a restrained palette (deep navy/ink, white, cool grey and one accessible blue accent); clean typography; generous spacing; clear hierarchy; consistent cards; crisp tables; clear focus states; subtle motion only when it improves feedback. No cyberpunk/neon aesthetic. Keep visual patterns consistent across Android and web.

Minimum quality:
- Touch targets approximately 48 dp or larger on Android.
- Readable text scaling and screen-reader labels.
- WCAG-aware contrast; never communicate state by colour alone.
- Loading skeleton/progress, empty state, actionable error, retry, offline/network state and success confirmation.
- Validate forms inline; preserve input on recoverable failures.
- Avoid exposing raw coordinates to students.
- Responsive portal for laptop, tablet and phone.

## 5. Engineering architecture and code quality

- Use a monorepo structure with `android-app/`, `lecturer-portal/`, `backend/`, `docs/`.
- Keep domain rules testable and independent of UI.
- Use typed DTOs and explicit API error mapping.
- Add structured logs with request/correlation IDs, but no secrets, passwords, full registration numbers or coordinates.
- Use server-side validation even if the client validates too.
- Add SQL constraints and indexes; enforce RLS.
- Handle Android lifecycle recreation and process death; do not keep Activity references in ViewModels.
- Do not block the main thread.
- Use parameterised queries / Supabase query APIs; never concatenate untrusted SQL.
- Include `README.md`, `.env.example`, `.gitignore`, database migrations, seed data, setup docs, architecture diagrams and ADRs for material decisions.

## 6. Required implementation order

### Phase 0 — inspect and scaffold
- Inspect tools, versions, workspace and repository.
- Create monorepo skeleton and root scripts/docs.
- Verify starter app and web portal both compile.

### Phase 1 — database and backend foundation
- Implement SQL schema and indexes.
- Implement role profile mapping and RLS policies.
- Seed fictitious course, classroom, lecturer and students.
- Implement session create/open/refresh/close functions.
- Implement QR token hashing, expiry and revocation.
- Implement check-in function with all server validations and duplicate-safe insertion.
- Add endpoint tests / local function tests.

### Phase 2 — lecturer web portal
- Auth and role guard.
- Courses/dashboard.
- Session creation and live QR display/countdown/refresh/close.
- Live register and CSV export.

### Phase 3 — student web fallback
- Responsive `/check-in` route that accepts only the signed/opaque ClassCheck URL format.
- Resolve session and show preview.
- Username + registration number validation.
- Browser one-time geolocation with rationale, permission errors, freshness and accuracy handling.
- Submit to same server check-in endpoint; show server result.

### Phase 4 — Android app
- Compose navigation and screens.
- Student identity form and scan action.
- QR scanner, payload parser and session preview.
- Foreground location permission/rationale and one current fix.
- Check-in API integration and result states.
- Room receipt cache/history and DataStore preferences.
- App Link/deep link handling for the same HTTPS QR URL when configured; provide a safe in-app scanner route even before domain association is configured.

### Phase 5 — QA, release and evidence
- Run formatter/linter/type checks/unit/integration/UI tests that the environment supports.
- Fix all P0 issues; document blocked checks.
- Build web production bundle and Android debug APK where tooling permits.
- Prepare demo data and scripted normal/negative cases.
- Capture genuine screenshots only from the actual running app.
- Update README and `to-do.md` based on actual evidence.

## 7. Acceptance gates — do not mark done without proof

- [ ] Android project syncs and compiles.
- [ ] Web app installs dependencies, type-checks, lints and builds.
- [ ] Supabase migrations apply from a clean local database or are manually verified with clear blocked notes.
- [ ] RLS is enabled and checked on client-exposed tables.
- [ ] Lecturer can sign in, create/open/refresh/close a session and display the QR.
- [ ] QR opened by phone/browser resolves to the correct active session.
- [ ] Student can enter username + registration number and submit a fresh location.
- [ ] A valid enrolled student inside the configured radius receives a server-confirmed receipt.
- [ ] Unknown student, wrong registration, not enrolled, expired/revoked token, closed session, poor/stale location, outside radius and duplicate are rejected with useful messages.
- [ ] Duplicate insert is prevented by the database even under concurrent requests.
- [ ] No background location permission exists.
- [ ] No service-role key or other privileged secret exists in client bundles or Git history.
- [ ] Student cannot access lecturer register or another student's protected records.
- [ ] CSV export requires lecturer/admin authorisation.
- [ ] Loading, empty, error and offline states exist.
- [ ] Tests are run and actual outcomes are recorded.
- [ ] README contains exact setup, environment, seed, test and run commands.
- [ ] Debug APK is produced where Android SDK is available, with path and hash recorded.

## 8. Definition of done and final response

At completion, provide:
1. Repository tree and key implementation decisions.
2. Exact setup commands for web, backend and Android.
3. Environment variables required and where to configure them.
4. Database migration/seed instructions.
5. Tests actually run with pass/fail/block status.
6. Build outputs and exact paths (APK, web build if applicable).
7. Remaining limitations and manual steps.
8. A list of items in `to-do.md` completed, blocked or deferred.

Do not report success for any operation that was not actually executed and verified. Start by inspecting the repository and toolchain, then build.
