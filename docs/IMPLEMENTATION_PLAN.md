# Implementation Plan and Group Workflow

## 1. Delivery strategy

Use short iterative sprints with a working vertical slice at each checkpoint. The critical path is: database/security -> lecturer creates live QR -> student scan/check-in -> server validates and records -> lecturer sees register -> test/build/document.

## 2. Four-week schedule

| Period | Focus | Deliverable / exit gate |
|---|---|---|
| Week 1, days 1–5 | Scope, wireframes, repo, schema, API, app skeleton | App and web starter build; ERD/API outline; migration baseline; team can run repo |
| Week 2, days 6–10 | Auth/roles, roster, course/session, QR tokens | Lecturer can open demo session and display a working expiring QR |
| Week 3, days 11–15 | Student flow, QR parsing, location, check-in | Valid student can scan, verify location and receive server receipt on a physical device/browser |
| Week 4, days 16–20 | Register/export, negative cases, accessibility, QA and submission | Core tests pass; debug APK; report, screenshots and demo rehearsal ready |

If actual deadline differs, preserve task order and compress scope by deferring P1 features, not by skipping security, duplicate protection or testing.

## 3. Work packages

| Work package | Responsibilities | Main outputs |
|---|---|---|
| WP1 Product/documentation | PRD, requirements, meeting notes, final report | Product docs and course traceability |
| WP2 UI/UX | User flows, wireframes, visual system, accessibility review | Screen flows and components |
| WP3 Android | Compose screens, QR, location, API, Room | Working student app and APK |
| WP4 Backend/database | Auth, schema, RLS, Edge Functions, geofence, constraints | Secure backend and migration tests |
| WP5 Lecturer portal | Dashboard, session lifecycle, QR display, register | Working portal |
| WP6 QA | Unit/integration/e2e/device tests and evidence | Test report, defect log, screenshots |
| WP7 Release/demo | Environment, APK, seed data, rehearsal, slides/report | Reproducible demo/submission |

## 4. Role allocation by team size

- **3 members:** Android; backend + portal; product/UI + QA/documentation. Everyone must still review/test at least one other area.
- **4 members:** Android; backend/database; web portal; UI/QA/docs/release.
- **5 members:** Android; backend/database; web portal; UI/UX; QA/docs/release.

Use real team names and actual contributions in the final report. Do not invent contribution statements.

## 5. Git workflow

- `main` is protected; use feature branches.
- Branch examples: `feature/student-scan`, `feature/session-qr`, `feature/geofence-check`, `feature/lecturer-register`, `test/checkin-edge-cases`, `docs/final-report`.
- Commit examples: `feat: implement session QR refresh`, `fix: reject stale location`, `test: cover duplicate check-in`, `docs: add setup steps`.
- Pull request includes summary, changed area, screenshots if UI, and tests run.
- No real student data, `.env`, service role keys, signing keystores or raw location logs in Git.

## 6. Change control

A proposed change must identify: user problem, scope/time impact, security/privacy impact, feature displaced, and approving team member. New ideas must not displace the live QR, roster validation, server-side location decision, duplicate prevention, test evidence or final demo.

## 7. Risk register

| Risk | Likelihood/impact | Response |
|---|---|---|
| GPS weak indoors | High/Medium | Tune radius/accuracy at demo location; retry/review path; test synthetic offsets |
| QR can be forwarded | Medium/Medium | Short expiry, refresh, enrolment and location validation; state residual risk |
| Identity pair can be shared | Medium/High | Explicit prototype limitation; future SSO/OTP |
| Supabase setup/credentials delayed | Medium/High | Create local setup early; seed fictitious data; mark real cloud deployment blocked if needed |
| Android SDK/emulator unavailable | Medium/High | Build web/backend first; document blocker; use physical device when available |
| Scope creep | High/Medium | Keep P0 scope; defer P1 |
| Merge conflicts | Medium/Medium | Assign file ownership, small PRs, frequent merges |
| Network unreliable at demo | Medium/High | Test before presentation; do not fake success; have recorded demo only as supplemental evidence, live build remains primary |
