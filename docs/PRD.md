# Product Requirements Document — ClassCheck

**Version:** 1.0 baseline · **Date:** 18 November 2026 · **Course:** MIU-SEN-301 Mobile Application Development

## 1. Product summary

ClassCheck is a QR-based university attendance system. A lecturer opens a course attendance session and displays a short-lived QR code. Students scan the code, arrive at a responsive check-in page or the Android app, enter their username and registration number, and submit a one-time foreground location. The server validates the session, token, student roster, course enrolment, location quality, geofence distance and duplicate status before recording attendance.

## 2. Problem

Manual roll calls and paper/spreadsheet registers consume class time, create transcription errors, complicate record retrieval and offer weak controls against proxy attendance. A digital system should reduce administrative friction while avoiding continuous student tracking.

## 3. Goals

1. Make an ordinary student check-in understandable and fast (target: under one minute after scanning on stable connectivity).
2. Allow lecturers to create, open, refresh and close attendance sessions.
3. Accept a check-in only for a live, valid QR token and an enrolled roster entry.
4. Enforce configurable classroom proximity with location accuracy/freshness checks.
5. Prevent duplicates using a database constraint, not only a client-side button state.
6. Give students and lecturers clear, useful outcomes.
7. Demonstrate mobile UI/UX, lifecycle-aware architecture, persistence, APIs, location, privacy, security, testing and deployment concepts from the course.

## 4. Non-goals

- Face recognition, biometrics or AI proctoring.
- Continuous/background location tracking.
- Guaranteed prevention of GPS spoofing or QR screenshot sharing.
- University-wide SIS integration in the class prototype.
- Timetable scraping, payments, chat or unrelated social features.
- Production-grade identity proof solely from username and registration number.

## 5. Users and permissions

| Role | Capabilities |
|---|---|
| Student | Resolve a session, submit own check-in, see server response and own locally cached receipts. Cannot see course register or other students' records. |
| Lecturer | Manage assigned course sessions, display/refresh/close QR, view register, export CSV. |
| Administrator | Manage profiles, courses, enrolments, classrooms and audit data. |
| Evaluator | Use fictitious demo accounts/data and inspect the project. |

## 6. Core user journeys

### Student
1. Open ClassCheck or scan the lecturer's QR with the phone camera.
2. The URL opens the installed Android app when the verified App Link is configured; otherwise it opens the responsive web check-in route.
3. The student sees course/session summary and enters username and registration number.
4. The app explains the one-time location requirement.
5. After the student taps verify, request a fresh foreground location fix.
6. Submit identity, QR token, coordinates, accuracy and capture timestamp to the server.
7. Display a success receipt only after the backend confirms the record; otherwise show a specific rejection and recovery guidance.

### Lecturer
1. Sign in.
2. Choose an assigned course and configured classroom.
3. Set a session window and radius, then create/open the session.
4. Display a QR with expiry timer.
5. Refresh or close the session when required.
6. Monitor the register and export CSV.

## 7. Functional requirements

| ID | Requirement | Priority | Acceptance criterion |
|---|---|---:|---|
| FR-01 | Student identity entry | P0 | Username and registration number are required, trimmed, validated and resolved against one active roster record. |
| FR-02 | QR session scan/open | P0 | Only a ClassCheck HTTPS URL with expected host/path and valid session/token format is accepted. |
| FR-03 | Session preview | P0 | Course, lecturer and session state/expiry are shown; no coordinates or sensitive roster data are exposed. |
| FR-04 | Lecturer sign-in | P0 | Lecturer portal uses Supabase Auth and role checks. |
| FR-05 | Session management | P0 | Assigned lecturer can create/open/refresh/close session with valid dates and configured radius. |
| FR-06 | Short-lived QR | P0 | Server generates opaque random token (>=128 bits entropy), stores hash, enforces default 5-minute expiry and supports revocation. |
| FR-07 | Location permission | P0 | Request only after user action and rationale; no background permission. |
| FR-08 | Geofence validation | P0 | Server calculates distance and rejects outside-radius, stale and inaccurate fixes. |
| FR-09 | Attendance persistence | P0 | Successful record is stored in PostgreSQL with server timestamp and unique session/student pair. |
| FR-10 | Duplicate protection | P0 | Repeat or concurrent check-in does not create a second record. |
| FR-11 | Result feedback | P0 | Success and each important rejection are mapped to understandable copy. |
| FR-12 | Student history | P1 | Android shows locally cached server-confirmed receipts; no cross-student disclosure. |
| FR-13 | Lecturer register | P0 | Assigned lecturer sees their session register and attendance count. |
| FR-14 | CSV export | P1 | Only assigned lecturer/admin can export a session register. |
| FR-15 | Manual exception | P1 | Optional override needs permission, mandatory reason and audit entry. |
| FR-16 | Robust state handling | P0 | Loading, empty, error, offline, permission-denied and retry states are implemented. |

## 8. Non-functional requirements

- **Security:** enforce server-side authorization, RLS, HTTPS, input validation and secret separation.
- **Privacy:** one-time foreground location; minimal retention; no raw coordinate logs or background tracking.
- **Reliability:** no false success; server-confirmed receipt only; database uniqueness.
- **Usability:** clear hierarchy, touch targets >=48 dp where practical, readable forms and actionable error messages.
- **Accessibility:** screen-reader labels, scalable text, logical focus order and non-colour-only status.
- **Performance:** on stable test connectivity, backend validation should normally complete within 3 seconds after location capture; separately measure location acquisition.
- **Maintainability:** modular MVVM Android app, typed web/backend contracts and checked-in migrations.
- **Compatibility:** select a current supported Android SDK and test at least one emulator/physical Android device if available.

## 9. Prototype identity caveat

The baseline check-in form matches username + registration number against a seeded/managed roster. This verifies that the pair exists and is enrolled; it does **not** prove that the person holding the phone owns that identity. The academic prototype must state this limitation. A production release must add university SSO, verified email OTP, passkey or another trustworthy identity mechanism before relying on attendance records for high-stakes decisions.

## 10. Product defaults

| Setting | Default | Constraints |
|---|---:|---|
| QR token lifetime | 5 minutes | Server-enforced; lecturer may refresh |
| Default classroom radius | 100 m | Configurable 10–1000 m |
| Maximum accepted location accuracy | 50 m | Configurable; poor accuracy asks for retry/review |
| Maximum location age | 60 seconds | Server checks request timestamp |
| Haversine Earth radius | 6,371,000 m | Server-side calculation |
| Background location | Disabled | No permission in app manifest |
| Coordinate retention | Not stored in attendance | Store distance, accuracy and capture time only |

## 11. Success measures

- 18/20 normal-lighting QR scans decode correctly in a practical test (record actual result).
- All scripted invalid/expired/closed session cases are rejected.
- Duplicate attempts produce one attendance row only.
- Inside/outside/poor-accuracy test points return the expected outcomes.
- Accepted record remains in PostgreSQL and appears in lecturer register.
- First-time test user completes standard flow with minimal guidance.
- No background location permission and no service-role key in client artifacts.

## 12. Assumptions and open configuration

- Team will create a Supabase project or run Supabase locally.
- Lecturer test account and fictitious students will be seeded/created by an authorised setup process.
- Classroom coordinates and test radius will be configured by the team at the actual demo location; do not guess real classroom coordinates.
- Web deployment requires HTTPS for browser geolocation and verified Android App Links.
- University identity provider is not assumed to be available for this prototype.
