# Security and Privacy Plan

## 1. Threat model summary

| Threat | Risk | Mitigation | Evidence |
|---|---|---|---|
| QR screenshot sharing | Token forwarded to another person | Short expiry, session binding, revocation, roster/enrolment and location checks | Old QR rejected after refresh/expiry |
| Registration number impersonation | Another student enters someone else's details | Prototype limitation acknowledged; verified SSO/OTP required for production | Report documents limitation; no false anti-impersonation claim |
| Duplicate submissions | Multiple taps/retries or race condition | Database unique constraint, idempotency and safe conflict response | Concurrent duplicate test |
| Fake client distance | Client lies about being inside radius | Server retrieves classroom config and calculates distance itself | Test manipulated distance field is ignored/not accepted |
| GPS spoofing | Mock location can mislead proximity validation | Freshness and accuracy checks; optional mock-location signal where reliable; lecturer review | Documented residual risk; do not claim impossible to spoof |
| Token brute force | Guessing session token | >=128-bit cryptographic random token, hash at rest, rate limits | Token generation/code review |
| Privilege escalation | Student accesses lecturer functions | Supabase Auth, server-side profile role/course ownership, RLS | Access-control tests |
| Data exposure | Student reads class register or others' history | Narrow Edge Function response, RLS, no public table access | Cross-role test |
| Secret leakage | Service role appears in client | Server secrets only; scan source and built bundles | Secret scan and manual review |
| Location overcollection | Unnecessary tracking or data retention | One foreground fix after user action; do not store raw coordinates; no background permission | Manifest inspection and DB schema |
| SQL / input injection | Malformed fields alter data/query | Schema validation and parameterised query APIs | Negative input tests |
| Network interception | Credentials/data intercepted | HTTPS, platform TLS validation, no cleartext production traffic | Network/config review |

## 2. Identity assurance limitation

The MVP collects a username and registration number and matches them to the roster. The pair is not a secret and may be known or shared. Therefore it is not strong authentication. Do not describe it as proof of identity. A real deployment must bind the student to a verified account using university SSO, verified email/OTP, passkey or another institution-approved identity source.

## 3. Location privacy

- Explain the reason for location collection before requesting permission.
- Request only foreground location and only at check-in.
- Do not request `ACCESS_BACKGROUND_LOCATION`.
- Do not poll or persist a location trail.
- Do not log latitude/longitude or place them in crash analytics.
- Do not store raw coordinates in attendance table.
- Store only server-computed distance, reported accuracy and capture timestamp for the minimum documented audit purpose.
- Show students only proximity result and optionally approximate distance; never expose classroom coordinates.
- If permission is denied or the fix is not good enough, show a useful error and lecturer-review route. Never silently accept.

## 4. Token and session security

- Use a cryptographic random generator and >=128 bits entropy.
- Store SHA-256 token hash, never the raw token.
- Return raw QR URL only to authorised lecturer at creation/refresh.
- Bind token hash to one session.
- Enforce expiry and revocation on the server.
- Validate session open state and time window separately from token expiry.
- Rate-limit public session-preview and check-in attempts.
- Avoid token values in logs, analytics, URLs recorded by third-party trackers or error reports. Disable query-string analytics capture on check-in pages.

## 5. Access control

- Supabase Auth for lecturer/admin.
- Verify user role and course ownership within Edge Functions.
- RLS enabled on every client-exposed table.
- No direct client insert/update for attendance, QR tokens or audit logs.
- Service-role secret available only to Edge Functions through secrets.
- Student receives only check-in response/own receipt; lecturer sees assigned course/session; admin has explicit privileges.

## 6. Operational safeguards

- Use HTTPS in deployment.
- Avoid verbose production errors.
- Add request IDs for support without leaking sensitive payloads.
- Keep dependencies updated; record selected stable versions.
- Never commit `.env`, app signing keystore, real class roster or exports.
- Document data retention/deletion rules before any live university use.
