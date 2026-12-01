# Architecture Decision Records

## ADR-001 — Native Android app with web check-in fallback

**Status:** Accepted  
**Decision:** Build a Kotlin/Jetpack Compose Android student app and a responsive Next.js portal that also serves as the student check-in fallback. QR uses HTTPS URL; Android App Links open the app when the domain association is configured.  
**Reason:** Meets the mobile application course focus while preserving the user's requested phone-camera-to-website workflow.

## ADR-002 — Supabase PostgreSQL + Edge Functions

**Status:** Accepted  
**Decision:** Use Supabase PostgreSQL, Auth, RLS and TypeScript Edge Functions.  
**Reason:** Managed relational persistence, role identity, server-side validation and relatively simple group-project setup. Keep privileged logic off the client.

## ADR-003 — Server is attendance authority

**Status:** Accepted  
**Decision:** Only server validates token, identity, enrolment, session, location accuracy/freshness, distance and duplicate rule.  
**Reason:** Client code can be modified; database uniqueness is required to prevent race duplicates.

## ADR-004 — Roster-pair student identity is prototype-only

**Status:** Accepted with limitation  
**Decision:** Keep username + registration number as the requested student entry fields, but explicitly classify this as roster matching rather than strong authentication.  
**Reason:** Preserves the course-project interaction without falsely claiming identity assurance. Production requires university SSO/OTP or an equivalent verified identity provider.

## ADR-005 — Minimal location retention

**Status:** Accepted  
**Decision:** Collect one foreground location fix at submit time, calculate server-side distance, store distance/accuracy/capture time but not raw coordinates, and never run background tracking.  
**Reason:** Provides the proximity signal with reduced privacy impact.

## ADR-006 — Local Supabase stack on non-default ports

**Status:** Accepted  
**Decision:** Run the project's Supabase stack entirely in Docker with API `55321` and PostgreSQL `55322`, containers prefixed `*_classcheck`, and Studio/SMTP/analytics/realtime/storage disabled. Do not share or disturb another local Supabase project.  
**Reason:** The user required an offline database, and another project already occupies the default Supabase ports. Non-default ports make both stacks coexist safely.

**Operational note:** On this machine `supabase start` did not always start the `edge-runtime` container. If functions return `503`/name-resolution errors, run `docker start supabase_edge_runtime_classcheck`. This is documented in the README.

## ADR-007 — Minimal service-role client inside Edge Functions

**Status:** Accepted  
**Decision:** Use a small typed `fetch` client (`_shared/supabase.ts`) for PostgREST and GoTrue calls with the service-role key instead of importing `@supabase/supabase-js` from JSR.  
**Reason:** The JSR import was unreliable in the local Edge runtime. The client keeps the privileged key server-side only, uses explicit `Prefer`/`Authorization` headers, and makes error handling and request scoping visible.

## ADR-008 — QR raw token never stored or rendered into page HTML

**Status:** Accepted  
**Decision:** Generate 32 random bytes (43-character base64url), store only the SHA-256 hash, and return the raw token only to the creating lecturer. The portal keeps the check-in URL in a short-lived httpOnly, SameSite=Lax cookie and embeds it as a QR data URL server-side. Refresh revokes the previous token atomically inside `issue_session_qr_token`.  
**Reason:** A database leak then cannot replay codes; XSS cannot read the token from JavaScript; screenshots outside the QR image do not expose the URL.

## ADR-009 — No Android App Links in the local build

**Status:** Accepted with limitation  
**Decision:** Do not declare App Links or a custom scheme. The Android scanner parses the QR URL, enforces an explicit host/path allow-list, and accepts HTTP only for `localhost`, `127.0.0.1` and `10.0.2.2`.  
**Reason:** App Links require an HTTPS domain and `assetlinks.json`. Claiming verification without a deployed domain would be false. The web fallback covers camera scans today; App Links remain a deployment task.

## ADR-010 — Lecturer sign-in rejects non-staff accounts in the action

**Status:** Accepted  
**Decision:** After a successful password grant, load the profile and require `role in (lecturer, admin)` and `is_active`; otherwise sign out and show a generic refusal. The `/sign-in` page only auto-redirects users who actually hold a staff profile.  
**Reason:** Playwright exposed a redirect loop: a signed-in student was bounced from `/dashboard` back to `/sign-in`, which redirected to `/dashboard` again. Authorising on role, not merely on the presence of a Supabase session, removes the loop and prevents students from holding a portal session.

## ADR-011 — Browser tests use real Chrome and the real local backend

**Status:** Accepted  
**Decision:** Keep `lecturer-portal/e2e/` Playwright tests in the repository. They start `next start`, sign in through the real forms, create sessions through the real Edge Functions, and use Playwright geolocation only for the browser location API. Logs are stored under `docs/test-evidence/`.  
**Reason:** Mocked auth or mocked check-in would not prove the integration. One real browser run caught both the server-action export bug and the student redirect loop, which unit tests could not.

## ADR-012 — Test-only database mutations for time and race cases

**Status:** Accepted  
**Decision:** The integration harness uses the local service role to move a QR `expires_at` and a session `ends_at` into the past, and to fire two simultaneous check-ins. It never mutates production data. Local demo keys are built into the script only when the target is `localhost`/`127.0.0.1`; another target requires explicit environment variables.  
**Reason:** Expiry and end-of-window rules cannot be waited out in a two-minute suite, and a race cannot be proven by sequential requests. The mutations exercise the same server code paths a real clock/race would.

## ADR-013 — Offline LAN is the primary presentation mode

**Status:** Accepted (supersedes the tunnel-first demo default)  
**Decision:** Run the presentation from the laptop over a private Wi-Fi network. `scripts/start-local.ps1` detects the LAN IPv4 address, starts the local Supabase stack, writes the LAN URL into the portal environment, the QR base and the Android allow-list, builds both clients, opens a session and checks the endpoints. Windows Firewall rules are scoped to the current `/24`. The Cloudflare tunnel scripts remain as an optional fallback, not the default.  
**Reason:** The venue Wi-Fi is not guaranteed to provide usable outbound internet, and public tunnels add a dependency that can fail during assessment. A LAN demo keeps the attendance authority on the same machine as the database and removes an external service from the critical path. The trade-off is that both devices must share a subnet, and the APK must be rebuilt when the laptop's IP changes.

## ADR-014 — Classroom coordinates come from Windows Location Services, never IP geolocation

**Status:** Accepted  
**Decision:** Read the laptop's venue from Windows Location Services (`scripts/locate-windows.ps1`) and pin the demo classroom to that fix. Allow an explicit `-Latitude`/`-Longitude` override. Do not use public-IP geolocation.  
**Reason:** On this network, IP geolocation resolved to Kano, hundreds of kilometres from the actual venue, which would make every genuine phone check-in fail. Windows Wi-Fi positioning produced a usable fix (about 200 m accuracy), and the 1 km demonstration radius covers that uncertainty. A manual override remains for venues where Windows cannot obtain a fix.

## ADR-015 — The APK is host-bound and rebuilt on network change

**Status:** Accepted with operational cost  
**Decision:** Bake the API base URL and the QR host allow-list into the debug APK at build time. `start-local.ps1` rebuilds the APK with `--offline` and publishes it at `/ClassCheck-demo.apk`. An APK built for a previous LAN IP is not expected to work.  
**Reason:** The scanner deliberately rejects unknown hosts (ADR-009). A wildcard or runtime-configurable host would weaken that check and make a malicious QR easier to disguise. The cost is a rebuild and reinstall after an IP change, which the runbook treats as a required step.

## ADR-016 — Tests read the live classroom centre

**Status:** Accepted  
**Decision:** The backend integration suite and the Playwright configuration read the demo classroom's latitude and longitude from the running database instead of hardcoding seed coordinates. Distance tests are expressed relative to that centre.  
**Reason:** The demo venue moves between runs. Hardcoded coordinates made a correct system fail after the classroom was relocated, and the failure looked like a product defect. Reading the live centre keeps the tests honest and venue-independent.

## ADR-017 — `stop-local.ps1` stops the portal by default

**Status:** Accepted  
**Decision:** Stop the Next.js process and leave Docker/Supabase running unless `-StopDocker` is passed.  
**Reason:** Restarting the portal is the common action between rehearsals; stopping the database makes the next start slower and risks losing an in-progress demo session. Explicit opt-in for Docker avoids accidental data loss while still providing a clean shutdown.

## ADR-018 — The venue anchor can be set from the lecturer's phone through the portal

**Status:** Accepted (extends ADR-014)  
**Decision:** Add a lecturer-portal page (`/venue`, backend function `set-classroom`) that takes one foreground location reading from the device that opened the page and re-anchors the demo classroom, with radius and accuracy thresholds, writing a `classroom_location_updated` audit entry. The reading is used once for the pin and is never stored as a student location.  
**Reason:** The laptop has no GPS receiver, and on a phone hotspot Windows Location Services degrades to a region-level estimate (observed ±200 km), which mis-anchors the hall and makes genuine check-ins fail with `OUTSIDE_RADIUS`. When the laptop is tethered to the phone, the phone is co-located with the laptop, so the phone's GPS is the most accurate available anchor. Manual `-Latitude`/`-Longitude` and Windows Location Services remain as alternatives.

## ADR-019 — Session-scoped simulation mode skips only the location checks

**Status:** Accepted for classroom demos (default off)  
**Decision:** Add `class_sessions.demo_mode` (migration `0003_session_demo_mode.sql`). The lecturer opts in per session via a checkbox on the new-session form. When enabled, `check-in` skips the location-based validations (staleness, accuracy, radius) but keeps every identity, enrolment, QR, window and rate-limit check; the recorded row stores a simulated distance of 0 metres and the receipt states that the location check was skipped. The flag is server-side only and is never trusted from a client claim.  
**Reason:** In a classroom demonstration the student device, the anchor and the network conditions vary more than the 1 km geofence can tolerate (cold GPS fixes, Wi-Fi positioning, hotspot NAT). The assessment must demonstrate the QR, identity, enrolment and database flow working end-to-end without being blocked by venue physics. The geofence remains the default for real attendance and returns as soon as the flag is unticked.
