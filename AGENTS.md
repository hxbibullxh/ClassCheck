# AGENTS.md — ClassCheck repository rules

## Source of truth
- Product and scope: `docs/PRD.md`.
- Architecture: `docs/ARCHITECTURE.md`.
- Database: `docs/DATABASE.md` plus checked-in SQL migrations.
- API: `docs/API_CONTRACT.md`.
- UI behaviour: `docs/UI_UX_SPEC.md`.
- Security/privacy: `docs/SECURITY_PRIVACY.md`.
- Acceptance tests: `docs/TEST_PLAN.md` and `docs/test-cases.csv`.
- Execution state: `to-do.md`.

If documents conflict, preserve the security rules first, then the API/data contracts, then screen details. Record material changes in `docs/DECISIONS.md` before silently changing a baseline.

## General
- Implement working features, not placeholder-only screens.
- TypeScript strict mode; Kotlin null-safety; explicit error handling.
- Small functions, meaningful names, no dead code or unexplained `TODO` comments.
- No secrets in source control. `.env.example` contains placeholders only.
- No privileged key in Android or browser code.
- Never store raw coordinates or precise location data in logs or durable attendance rows.
- Never add background location permission.
- Server decides attendance; clients display decisions.
- Every data query must be scoped to the current role and relevant course/session.
- No fabricated test evidence.

## Before each coding task
1. Read relevant project documents and current `to-do.md` item.
2. Inspect affected files and nearby patterns.
3. Implement the smallest complete vertical slice.
4. Add/update automated tests.
5. Run the narrow test, then broader tests if reasonable.
6. Update docs and tick the task only when evidence supports completion.

## Backend security
- Validate all payloads at the Edge Function boundary.
- Authenticate lecturer/admin operations and verify profile role plus course ownership server-side.
- Use service-role access only inside Edge Functions. Never trust caller-supplied role, student ID, course ID ownership, `present`, distance, or radius values.
- Derive the student's profile by roster matching username + registration number for prototype scope; do not reveal whether a username or registration number independently exists.
- Hash QR tokens before database lookup. Store only token hashes.
- Use server timestamps and atomic inserts/unique constraints.
- Apply RLS on tables accessible through the Supabase client.
- Return safe, stable error codes; never return stack traces or database internals.

## Android
- Compose UI must be state-driven and lifecycle-aware.
- Keep Activity/Context references out of ViewModels.
- Use coroutines off the main thread for I/O.
- Handle camera/scanner and location permissions being denied, revoked or unavailable.
- Do not repeatedly request location. Obtain one current foreground fix during check-in.
- Room contains only the user's own server-confirmed receipt cache; no source-of-truth attendance writes.

## Web
- Protect lecturer/admin routes on the server, not only by hiding navigation links.
- Escape/render user-controlled content safely.
- Use server actions/route handlers or Edge Functions for privileged actions; no service role in client code.
- Public check-in route exposes only session summary required for check-in.

## UX and accessibility
- Every async action gets progress feedback and an error/retry outcome.
- Every screen has a useful empty state where applicable.
- Do not rely on colour alone.
- Keep text legible and controls keyboard/screen-reader accessible.
- Preserve the username and registration number inputs after a recoverable failure.

## Commits and reviews
- Use focused commits (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`).
- Prefer feature branches and pull requests for group work.
- Never commit `.env`, signing credentials, real student records, exported class lists or private location data.
