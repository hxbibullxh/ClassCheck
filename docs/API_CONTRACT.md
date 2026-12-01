# API Contract — ClassCheck

All endpoints use HTTPS and JSON. The implementation may call Supabase Edge Function URLs directly (`/functions/v1/<name>`), but it must preserve the semantics below. Use stable error codes and typed request/response models.

## 1. Common response envelope

Success:
```json
{
  "success": true,
  "data": { "id": "uuid" },
  "request_id": "server-generated-id"
}
```

Failure:
```json
{
  "success": false,
  "error": {
    "code": "OUTSIDE_RADIUS",
    "message": "Your reported location is outside the allowed classroom area.",
    "retryable": true
  },
  "request_id": "server-generated-id"
}
```

Never send SQL errors, stack traces, secrets, token hashes or full roster information to a client.

## 2. Endpoints

| Method | Function / logical route | Access | Purpose |
|---|---|---|---|
| POST | `create-session` | Lecturer/admin | Create a draft session for an assigned course |
| POST | `open-session` | Lecturer/admin | Open session and create initial QR token |
| POST | `refresh-session-qr` | Lecturer/admin | Revoke previous QR token and issue a fresh token |
| POST | `close-session` | Lecturer/admin | Close session and revoke active tokens |
| GET | `get-session-preview?session_id=...&token=...` | Public, narrow response | Resolve a token and return minimal session/course preview |
| POST | `check-in` | Public, rate limited, narrow operation | Validate student identity, enrolment, QR and location; create attendance |
| GET | `get-session-register?session_id=...` | Assigned lecturer/admin | Return register and summary |
| GET | `export-session-csv?session_id=...` | Assigned lecturer/admin | Download CSV |
| POST | `override-attendance` | Lecturer/admin, P1 | Audited exception with mandatory reason |
| POST | `set-classroom` | Lecturer/admin | Re-anchor a classroom's location pin and thresholds; audited |

## 3. Create session

Request:
```json
{
  "course_id": "uuid",
  "classroom_id": "uuid",
  "starts_at": "2026-11-18T08:00:00Z",
  "ends_at": "2026-11-18T10:00:00Z",
  "radius_m": 100,
  "max_accuracy_m": 50
}
```

Rules: authenticated lecturer must own course or be admin; classroom active; `ends_at > starts_at`; radius 10–1000 m; accuracy threshold within configured bounds. The server obtains `created_by` from auth claims, never from request body. An optional `"demo_mode": true` marks the session as a classroom simulation (see ADR-019): check-in then skips only the location validations; identity, enrolment, QR and rate limits still apply. Omitted or `false` keeps the full geofence. The response includes `demo_mode`.

## 4. Open / refresh session

Open request:
```json
{ "session_id": "uuid" }
```

Success (raw token returned only to authorised lecturer once):
```json
{
  "success": true,
  "data": {
    "session_id": "uuid",
    "status": "open",
    "qr_url": "https://classcheck.example/check-in?session=uuid&token=opaque-token",
    "token_expires_at": "2026-11-18T08:05:00Z"
  }
}
```

The database stores only the token hash. Refresh revokes all active prior tokens for the session before issuing a new token. Close sets status `closed` and revokes active token(s).

## 5. Session preview

Query contains `session_id` and raw token. Validate token hash, expiry, revocation, parent session status and session time window. Return only:
```json
{
  "success": true,
  "data": {
    "session_id": "uuid",
    "course_code": "MIU-SEN-301",
    "course_title": "Mobile Application Development",
    "lecturer_display_name": "Demo Lecturer",
    "status": "open",
    "session_ends_at": "2026-11-18T10:00:00Z",
    "token_expires_at": "2026-11-18T08:05:00Z"
  }
}
```

Do not return classroom coordinates, other students, registration numbers or lecturer private data.

## 6. Check-in

Request:
```json
{
  "session_id": "uuid",
  "qr_token": "opaque-random-token",
  "username": "demo.student01",
  "registration_number": "MIU/SE/DEMO001",
  "location": {
    "latitude": 6.000000,
    "longitude": 3.000000,
    "accuracy_m": 18.0,
    "captured_at": "2026-11-18T09:02:12Z"
  },
  "idempotency_key": "uuid-generated-by-client"
}
```

The coordinates above are fictitious example values only. Do not use actual student numbers or publish classroom coordinates in public screenshots.

Server validation order:
1. Validate payload shape, coordinate bounds and string lengths.
2. Apply rate limit; do not disclose which identity field failed.
3. Find one active student profile matching both username and registration number.
4. Load session and verify status `open`, current server time within start/end window.
5. Hash QR token and verify session binding, not revoked and not expired.
6. Verify student active and enrolled in the session course.
7. Validate location timestamp age <= session maximum (default 60 seconds).
8. Validate reported accuracy <= configured maximum (default 50 m).
9. Calculate Haversine distance on server from reported location to classroom centre.
10. Reject if distance exceeds session radius.
11. Insert attendance using server time and unique `(session_id, student_id)` constraint. Handle unique conflict as duplicate.
12. Return server-confirmed receipt.

For a session created with `demo_mode` (ADR-019), steps 7–10 are skipped and the stored/reported distance is a simulated `0` m; the receipt `message` states that the location check was skipped. Steps 1–6 and 11–12 are unchanged.

Success `201`:
```json
{
  "success": true,
  "data": {
    "status": "RECORDED",
    "attendance_id": "uuid",
    "receipt_code": "A1B2C3D4E5F60708",
    "course_code": "MIU-SEN-301",
    "checked_in_at": "2026-11-18T09:02:14Z",
    "distance_m": 24.6,
    "message": "Attendance recorded successfully."
  }
}
```

## 7. Set classroom venue

Request (authenticated lecturer or admin):
```json
{
  "classroom_id": "uuid",
  "latitude": 9.011235,
  "longitude": 7.587205,
  "accuracy_m": 12.0,
  "radius_m": 1000,
  "max_accuracy_m": 250
}
```

Rules: authenticated staff; classroom must exist and be active; latitude −90–90; longitude −180–180; radius 10–1000 m; accuracy threshold 5–250 m. The reading's `accuracy_m` is optional metadata stored only in the audit log. The server updates the classroom pin and thresholds, writes a `classroom_location_updated` audit entry, and returns the updated row. The reading is never stored as a student location.

## 8. Error codes

| HTTP | Code | Meaning | Client guidance |
|---:|---|---|---|
| 400 | `INVALID_REQUEST` | Missing/malformed fields or invalid coordinates | Correct details and retry |
| 401 | `UNAUTHENTICATED` | Protected lecturer request lacks valid session | Sign in again |
| 403 | `IDENTITY_OR_ENROLMENT_INVALID` | Identity pair not active/matched or student not enrolled | Check details / contact lecturer; avoid revealing which field matched |
| 403 | `FORBIDDEN` | Lecturer cannot manage this course/session | Return to assigned courses |
| 404 | `SESSION_NOT_FOUND` | Unknown session | Scan current class QR |
| 409 | `SESSION_CLOSED` | Session is closed or outside time window | Ask lecturer whether session is still open |
| 409 | `ALREADY_RECORDED` | Existing attendance for this student/session | Show existing receipt where safe |
| 422 | `INVALID_OR_EXPIRED_QR` | Token invalid, expired or revoked | Scan latest QR |
| 422 | `STALE_LOCATION` | Fix too old | Capture location again |
| 422 | `LOW_LOCATION_ACCURACY` | Accuracy exceeds threshold | Move to clearer area and retry; otherwise lecturer review |
| 422 | `OUTSIDE_RADIUS` | Distance exceeds allowed radius | Move nearer to classroom or contact lecturer if GPS is wrong |
| 422 | `LOCATION_PERMISSION_DENIED` | Client did not obtain location | Explain settings/retry; no automatic acceptance |
| 429 | `RATE_LIMITED` | Too many attempts | Wait before retrying |
| 500 | `INTERNAL_ERROR` | Unexpected server failure | Show request ID and safe retry guidance |
| 503 | `SERVICE_UNAVAILABLE` | Backend unavailable | Do not claim attendance; retry while session open |

## 9. Lecturer register

Return only records belonging to the requested session if the caller owns its course or is admin. Suggested response fields: student display name, registration number, username, status, checked-in server time, distance and accuracy. Do not return email or other unnecessary fields. Protect CSV export the same way.

## 10. Idempotency and duplicate handling

The client sends a UUID idempotency key for retry correlation, but the database unique constraint on `(session_id, student_id)` is the final duplicate guard. If a duplicate exists, return `409 ALREADY_RECORDED` and, where safe, its existing receipt. A retry after a network timeout must never create a second row.
