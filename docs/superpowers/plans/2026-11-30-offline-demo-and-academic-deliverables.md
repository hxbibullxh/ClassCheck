# Offline Demo and Academic Deliverables Plan

> **For the agent:** Execute natively in the current session. The user asked for the finished deliverables and a git publish, not a plan-review pause.

**Goal:** Make ClassCheck runnable on the laptop and phone with no internet, then produce the UML/OOP/SDLC/report documentation and publish the project to git.

**Architecture:** A local-only PowerShell runner detects the laptop LAN IP, configures Supabase, the Next.js portal, the QR base URL and the Android APK for that IP, builds everything, starts the stack, seeds the classroom, and opens a demo session. No Cloudflare tunnels are used. The academic documents are generated from the real schema, API, Android and portal code, with Mermaid diagrams that render on GitHub.

**Tech Stack:** PowerShell 5.1, Docker Desktop, Supabase CLI/PostgreSQL/Edge Functions, Next.js 15 + TypeScript + Tailwind, Kotlin/Compose/MVVM/Room/DataStore/Retrofit/Code Scanner/Fused Location, Playwright, Vitest, Gradle.

**Spec:** The existing `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/API_CONTRACT.md`, `docs/SECURITY_PRIVACY.md`, `docs/TEST_PLAN.md`, and the user's 30 Nov 2026 request.

## Global Constraints

- No internet required for the demo itself after dependencies/images are present.
- Phone and laptop must be on the same Wi-Fi; the phone installs the LAN APK.
- No service-role key in the APK or browser bundle.
- No raw coordinates in durable storage or logs.
- QR host allow-list must include the current LAN IP; cleartext HTTP is allowed only for private LAN/localhost hosts.
- QR tokens expire after 5 minutes; the register page must refresh them.
- Never fabricate test evidence; mark untested items `[!]` or PARTIAL.
- Never commit `.env.local`, `local.properties`, `.run/`, QR tokens, APKs, or logs containing live secrets.

## Review Focus

- LAN IP changes after a reboot or Wi-Fi reconnect; the portal and APK must be rebuilt against the new IP.
- Windows Firewall blocks ports 3000/55321 for the phone; the runner must create scoped rules or explain the prompt.
- The QR host allow-list and Android network-security config must match the current LAN IP.
- Windows Location Services gives a Wi-Fi fix with ~200 m accuracy; the classroom radius must cover it, and the phone GPS must still be within 250 m accuracy.
- Git must not publish live QR tokens, `.env.local`, `local.properties`, or unsanitised evidence logs.

---

### Task 1: Offline local runner and helpers

**Files:**
- Create: `scripts/start-local.ps1`
- Create: `scripts/stop-local.ps1`
- Create: `scripts/locate-windows.ps1`
- Create: `docs/OFFLINE_RUNBOOK.md`
- Modify: `README.md`
- Modify: `.gitignore`

**Deliverable:** One command starts Docker, Supabase, the portal, the LAN APK and a demo session; `stop-local.ps1` stops the portal; `locate-windows.ps1` reads and optionally saves the laptop's Windows location.

- [ ] Write the scripts and docs.
- [ ] Run `start-local.ps1` from a clean reboot-like state.
- [ ] Verify portal, API, APK, session preview and a real check-in over the LAN.
- [ ] Verify `stop-local.ps1` stops the portal without stopping Docker.
- [ ] Commit.

### Task 2: UML, class diagram, structural UML, methods, lifecycle, OOP and SDLC

**Files:**
- Create: `docs/UML_AND_OOP.md`
- Create: `docs/SDLC_AND_LIFECYCLE.md`
- Create: `docs/PROJECT_REPORT.md`

**Deliverable:** A GitHub-renderable academic design document with Mermaid use-case, class, sequence, activity, state, component, deployment, package and ER diagrams; method tables; OOP mapping; lifecycle management; SDLC phases; and a report draft with placeholders for personal details.

- [ ] Write the design and SDLC documents from the real code.
- [ ] Write the report draft.
- [ ] Validate all Mermaid blocks with a parser or a renderer.
- [ ] Commit.

### Task 3: Documentation and evidence alignment

**Files:**
- Modify: `docs/DECISIONS.md`
- Modify: `docs/DEMO_AND_SUBMISSION.md`
- Modify: `docs/TEST_EVIDENCE.md`
- Modify: `to-do.md`
- Modify: `README.md`

**Deliverable:** The docs describe the LAN/offline mode, the Windows location fix, the 8/8 localhost Playwright result, and the phone success without contradicting the old tunnel instructions.

- [ ] Update ADRs for LAN-only mode and Windows Location Services.
- [ ] Record the verified phone check-in and the offline runner evidence.
- [ ] Tick only items with evidence; mark blocked items.
- [ ] Commit.

### Task 4: Git hygiene and publish

**Files:**
- Modify: `.gitignore`
- Create: `.gitattributes` (if useful)
- Create: `docs/GIT_PUBLISH.md`

**Deliverable:** A clean local git repository with no secrets, a first commit, and either a pushed remote or exact blocked-publish instructions.

- [ ] Scan for secrets and untracked local-only files.
- [ ] Initialise the repository and commit.
- [ ] Check for a GitHub CLI or remote; publish if available.
- [ ] If blocked, create a local bundle and document the exact push commands.
- [ ] Commit and report the result honestly.

---

## Verification

- `npm run check`, `npm run build`, and `npx playwright test` against `http://127.0.0.1:3000`.
- Android `testDebugUnitTest` and `assembleDebug`.
- Real phone check-in or, if the phone is unavailable, a server-side check-in plus a note that the physical phone was already verified on 30 Nov 2026.
- `git status` clean, no secrets in `git ls-files`.
- All Mermaid diagrams parse.
