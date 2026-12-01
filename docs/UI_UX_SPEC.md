# UI/UX Specification

## 1. Product feel

ClassCheck should feel like a credible university utility: calm, clear, dependable and quick. Use a restrained ink/navy + white + cool-grey palette with a single accessible blue accent. Avoid excessive gradients, neon, decorative clutter and generic admin-template styling. Typography should be legible and hierarchy obvious.

## 2. Shared design rules

- Mobile-first student flow; responsive portal for phone/tablet/laptop.
- Minimum touch target approximately 48 dp on Android.
- Clear page title, one primary action and secondary actions with predictable placement.
- Inputs have persistent labels, helper text and inline validation.
- All asynchronous operations display progress and block accidental duplicate submit while in flight.
- Never use colour alone for success/error; include icon + text + status label.
- Accessibility: scalable text, semantics/content descriptions, keyboard focus, screen-reader order and contrast checks.
- Use actual icons from a consistent icon family; do not use emoji as UI icons.

## 3. Student Android screens

### S1 — Welcome / Identity
Purpose: explain the service and identify the student against the roster.
Elements:
- ClassCheck mark/name and one-line promise.
- Username field.
- Registration number field.
- Continue button.
- Short privacy explanation and privacy notice link.
States: empty, invalid format, identity not recognised (generic), loading, network error.

Validation: trim whitespace; username 2–50 characters; registration number non-empty and within documented length; never log values. Do not claim the pair is strong authentication.

### S2 — Home / Scan
Elements:
- Greeting when known from last successful lookup.
- Large “Scan attendance QR” primary action.
- Short instruction: scan the code shown by your lecturer.
- Recent receipts count/list from Room.
- Privacy/help links.
States: no history, scanner unavailable, camera/scanner cancellation, offline banner.

### S3 — Session Preview
Elements:
- Course code and title.
- Lecturer display name.
- Session end and QR expiry timer where provided.
- Session status pill with text.
- Continue button.
States: loading, invalid QR, expired, revoked, closed session, not started, network error.

### S4 — Verify / Check-in Confirmation
Elements:
- Student display name/username and masked registration number.
- Course/session summary.
- Plain explanation: location is checked once to confirm proximity to the configured classroom; no background tracking.
- “Verify location and mark attendance” primary action.
- Back/cancel secondary action.
States: rationale, permission prompt, approximate only, precise denied, location services off, location timeout, poor accuracy, submitting, offline.

Do not request location automatically on app launch or before the user taps the explicit check-in action.

### S5 — Result / Receipt
Success content:
- Strong text: “Attendance recorded”.
- Receipt code, course code, server timestamp and approximate distance if useful.
- Save receipt locally.
- Back to home.

Failure content:
- Plain-language reason and code mapping from API contract.
- Retry only when retryable.
- Preserve identity inputs on recoverable errors.
- Never show success until the backend confirms it.

### S6 — History
- List only locally cached server-confirmed receipts belonging to this device/user context.
- Course, date/time, status and receipt code.
- Empty state for new users.
- Pull-to-refresh only if a protected student-auth endpoint is implemented; otherwise label records as locally cached and do not imply full cloud sync.

### S7 — Privacy / Help
- Explain why location is needed and when it is collected.
- Explain who can see attendance details.
- State no background tracking.
- Show current app permissions/settings link.
- Clear cached receipt option with confirmation.

## 4. Lecturer portal screens

### L1 — Sign-in
- Email and password / Supabase Auth-supported method.
- Clear invalid credential and network states.
- Never reveal whether an email exists.

### L2 — Dashboard
- Assigned course cards/list.
- Recent sessions and status.
- Quick create-session action.
- Empty state when no course assigned.
- No cross-course data leakage.

### L3 — Create Session
Fields:
- Course (assigned courses only).
- Classroom (configured classrooms only).
- Start and end time.
- Radius in metres (default 100; min 10, max 1000).
- Optional accuracy threshold using configured range.
Actions: Create draft / Open now.
Validation: required fields, end > start, valid radius, valid selected course/classroom.

### L4 — Live Session / QR
- Large QR code.
- Course/session metadata.
- Token expiry countdown, session end time and open/closed state.
- Refresh QR action with confirmation; old token becomes invalid.
- Close session action with confirmation.
- Accepted attendance count.
- Live register panel/table with accessible empty/loading/error states.

### L5 — Attendance Register
- Student display name, registration number, check-in time, status, distance and reported accuracy.
- Search/filter only inside this session.
- CSV export.
- Optional override action P1 with mandatory reason and audit log.

## 5. Web student fallback

The phone's native camera should open the same `/check-in` HTTPS URL. It should mirror the Android flow with:
- Minimal session preview.
- Username + registration number inputs.
- Location rationale immediately before browser geolocation request.
- Clear permission-denied, timeout, unsupported and poor-accuracy states.
- Submission to the exact same `check-in` Edge Function.
- Server-confirmed receipt or error.

Browser geolocation requires a secure context (HTTPS in deployment; localhost for local development). If browser support or permissions fail, do not silently bypass location verification.

## 6. Content and microcopy

Prefer simple copy:
- “Scan the QR code displayed by your lecturer.”
- “We check your location once when you submit attendance. ClassCheck does not track you in the background.”
- “Your location could not be read accurately. Move to a clearer area and try again.”
- “This QR code has expired. Ask your lecturer to display the current code.”
- “You appear to be outside the allowed classroom area.”
- “Attendance recorded. Keep this receipt as confirmation.”
- “We could not confirm attendance. Your check-in has not been submitted.”

## 7. Motion

Use motion sparingly: subtle route transitions, button loading state, QR expiry countdown, success confirmation. Respect reduced-motion settings. No long animated intros or transitions that slow check-in.
