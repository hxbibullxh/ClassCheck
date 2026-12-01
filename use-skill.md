# use-skill.md — AI engineering workflow

The coding agent must use the tools and skills actually available in its environment. Do not claim a skill/tool was used if it was not available.

## Required workflow

### 1. Reconnaissance
- Inspect all repository files and git status before editing.
- Inspect installed runtimes: Java/JDK, Android SDK, Gradle, Node, package manager, Docker and Supabase CLI.
- Identify existing design systems, code conventions, MCP servers and project-specific instructions.
- Read this package's product, architecture, security, API and test documents.

### 2. Planning and task management
- Break work into small vertical slices in `to-do.md`.
- Work from P0/core flow to P1 polish, not from visual polish to core logic.
- Keep `to-do.md` truthful and current. Use `[x]` only after implementation and verification; use `[!]` for blocked; use `[ ]` for outstanding.
- For a major change, write a short decision record in `docs/DECISIONS.md`.

### 3. Design and UI implementation
- If Figma MCP or Pencil MCP is available, use it to explore/produce a consistent component and screen system. If unavailable, implement directly from `docs/UI_UX_SPEC.md` and record that no design MCP was available.
- If a browser automation tool, Playwright or browser-use is available, use it to inspect the actual responsive portal and validate key flows.
- Avoid generic AI-dashboard output. Use the design quality criteria and consistency rules in the UI specification.

### 4. Coding standards
- Android: idiomatic Kotlin, Compose, MVVM, coroutines/Flow, Room, DataStore, lifecycle-aware APIs.
- Web: TypeScript strict, accessible React/Next patterns, form schemas and typed API clients.
- Backend: TypeScript Edge Functions, schema validation, role enforcement, safe errors, SQL constraints and RLS.
- Keep code reviewable and testable. Do not create a huge monolithic component/function.

### 5. Testing and review
- Run static analysis, formatters, type checks, lints, unit tests, integration tests and UI/e2e tests available in the project.
- Use Playwright for portal critical flows if it is installed/configured; otherwise use the closest available browser test and state the limitation.
- Use JUnit/Compose UI tests for Android where possible. If an emulator or device is unavailable, run unit/build checks and clearly mark device testing blocked.
- Use CodeRabbit or equivalent review integration if actually configured; do not invent a review result.
- Use TestSprite only if present and useful; do not block core testing on an unavailable service.
- Fix all P0 defects before calling the MVP ready.

### 6. Security review
- Search code and built bundles for `service_role`, secret keys, passwords and private values.
- Confirm RLS is enabled and policies are not overly broad.
- Verify student and lecturer access boundaries.
- Confirm no background location permission and no raw coordinate logging/persistence.
- Check that QR tokens are opaque, hashed at rest, expiring and revocable.

### 7. Delivery
- Produce an accurate final status: `PASS`, `FAIL`, or `BLOCKED` per gate.
- Provide actual run commands and build artifact paths.
- Update docs, README and to-do checklist.
- Do not make claims about deployment until a real deployment has been performed and checked.

## Suggested use of available tools

| Tool/skill | Use when available | Required evidence |
|---|---|---|
| OpenCode / coding agent | Primary implementation | Changed files and commands run |
| Figma MCP / Pencil MCP | UI planning and design system | Frames/tokens or note that unavailable |
| Playwright | Web portal smoke/e2e | Test report and screenshots from actual run |
| CodeRabbit | PR review | Actual review output or unavailable note |
| TestSprite | Supplementary app testing | Actual test output or unavailable note |
| Gradle / Android SDK | Android build | Build log and APK path |
| Supabase CLI / Docker | Local backend | Migration/function test output |
