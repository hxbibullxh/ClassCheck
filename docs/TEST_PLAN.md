# Test Plan and Acceptance Evidence

## 1. Test strategy

Use a layered test approach:
- Unit: validators, QR URL parser, Haversine calculation, API result/error mapping, Compose ViewModel state.
- Backend function/integration: session rules, token hash/expiry/revocation, roster/enrolment, geofence, duplicate insert and access control.
- Web UI/e2e: lecturer creates session, QR page renders, student fallback completes check-in, invalid cases show correct messages.
- Android UI/device: permission states, scanning, deep link, network states, lifecycle recreation, receipt persistence.
- Security: RLS and role-boundary tests, service-role scan, manifest permission scan, raw-location retention scan.

## 2. Core test cases

| ID | Scenario | Expected result | Priority |
|---|---|---|---|
| TC-01 | Valid enrolled student, open session, active QR, fresh accurate location inside radius | One attendance row; success receipt | P0 |
| TC-02 | Malformed QR URL | Rejected before session submission | P0 |
| TC-03 | QR token not found | `INVALID_OR_EXPIRED_QR`; no row | P0 |
| TC-04 | Expired token | Rejected; no row | P0 |
| TC-05 | Revoked token after refresh | Old token rejected; new token accepted | P0 |
| TC-06 | Closed session | `SESSION_CLOSED`; no row | P0 |
| TC-07 | Session outside start/end window | Rejected; no row | P0 |
| TC-08 | Unknown username/registration pair | Generic identity rejection; no roster detail leak | P0 |
| TC-09 | Student not enrolled | Rejected; no row | P0 |
| TC-10 | Wrong registration number for username | Generic identity rejection | P0 |
| TC-11 | Accurate fresh location outside radius | `OUTSIDE_RADIUS`; no row | P0 |
| TC-12 | Location accuracy exceeds threshold | `LOW_LOCATION_ACCURACY`; retry/review | P0 |
| TC-13 | Location timestamp older than threshold | `STALE_LOCATION`; no row | P0 |
| TC-14 | Location permission denied | No check-in; clear recovery guidance | P0 |
| TC-15 | Location services unavailable/timeout | No check-in; retry state | P0 |
| TC-16 | Double tap / concurrent duplicate submission | Exactly one row; other request gets duplicate result | P0 |
| TC-17 | Network failure before server confirmation | No success shown; retry guidance | P0 |
| TC-18 | Server insert succeeds but response lost, client retries | No duplicate; existing receipt resolved safely | P0 |
| TC-19 | Student calls lecturer register/export | 401/403; no data | P0 |
| TC-20 | Lecturer accesses another lecturer's course | 403; no data | P0 |
| TC-21 | Lecturer refreshes QR | Prior token revoked; new token works | P0 |
| TC-22 | QR scan under normal/dim lighting | Record actual scan success rate; helpful retry on failure | P1 |
| TC-23 | Android app process recreated during flow | State recovers safely; no false success | P1 |
| TC-24 | Text enlarged / screen reader / keyboard navigation | Controls remain usable and labelled | P1 |
| TC-25 | Raw location audit | No raw coordinate in attendance table/logs/build analytics | P0 |
| TC-26 | Service-role secret scan | No privileged key in Android APK/web bundle/Git | P0 |
| TC-27 | Student view of history | Only own locally cached receipts; no cross-student data | P0 |
| TC-28 | CSV export | Correct session rows; lecturer/admin only | P1 |

## 3. Geofence test points

Do not guess classroom coordinates. Configure test point/radius at the actual demo venue, then create synthetic points relative to it:
- Point A: safely inside radius, reported accuracy within threshold, timestamp fresh -> accepted if all other rules pass.
- Point B: safely outside radius, accurate and fresh -> rejected `OUTSIDE_RADIUS`.
- Point C: inside radius but accuracy above maximum -> rejected `LOW_LOCATION_ACCURACY`.
- Point D: inside radius but timestamp too old -> rejected `STALE_LOCATION`.
- Point E: invalid latitude/longitude -> rejected `INVALID_REQUEST`.

Record configured radius and synthetic offsets in test evidence. Do not publish real coordinates unnecessarily.

## 4. Build/test commands

The implementation agent must add exact root-level commands once tooling is selected. Expected categories:
- Web: install, lint, typecheck, unit tests, Playwright tests, production build.
- Android: Gradle unit tests, lint, Compose UI/instrumented tests, debug APK build.
- Backend: local Supabase start, migration reset, seed, Edge Function tests.

## 5. Evidence format

For each test, record:
- ID, date/time, environment/device/browser.
- Preconditions/test data (fictitious only).
- Steps executed.
- Expected result.
- Actual result.
- PASS/FAIL/BLOCKED.
- Screenshot/log reference from a real run.

Never manufacture test data or claim tests were run when they were not.
