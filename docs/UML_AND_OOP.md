# ClassCheck — UML, Object-Oriented Design and Methods

**Project:** ClassCheck — QR-Based Smart Attendance with Proximity Verification  
**Course:** MIU-SEN-301 Mobile Application Development  
**Document date:** 1 December 2026

This document is generated from the implementation in this repository, not from an earlier design sketch. The database section reflects the applied migrations; the method tables reflect the current source files.

---

## 1. System scope

ClassCheck has three cooperating parts:

1. **Android student app** — Kotlin, Jetpack Compose, MVVM, Room, DataStore, Retrofit, CameraX/Code Scanner, Fused Location Provider.
2. **Lecturer portal and student web fallback** — Next.js 15, React 19, TypeScript, Tailwind CSS, server-side Supabase session handling.
3. **Backend** — Supabase PostgreSQL, Row Level Security, SQL RPCs and eight TypeScript Edge Functions running on Deno.

The server is the attendance authority. The phone supplies a QR token, a roster identity and one location fix. The server validates the session, token, enrolment, timing, accuracy and Haversine distance, then writes the attendance row.

### Actors

| Actor | Goal |
|---|---|
| Student | Scan a QR, confirm identity, share one location fix, receive a receipt. |
| Lecturer | Create/open a session, display a QR, monitor the register, refresh/close, export CSV. |
| Administrator | Read any course/session/register; audit access. |
| Supabase Auth | Authenticates staff and students. |
| Windows Location Services | Supplies the laptop venue fix for the demo classroom. |

---

## 2. Use case diagram

```mermaid
flowchart LR
    Student((Student))
    Lecturer((Lecturer))
    Admin((Administrator))
    Auth[[Supabase Auth]]
    Location[[Phone GPS]]

    subgraph ClassCheck["ClassCheck system"]
        UC1([Scan attendance QR])
        UC2([Confirm roster identity])
        UC3([Share one foreground location])
        UC4([Receive attendance receipt])
        UC5([View attendance history])
        UC6([Sign in to lecturer portal])
        UC7([Create class session])
        UC8([Open session and issue QR])
        UC9([Refresh QR code])
        UC10([Monitor live register])
        UC11([Close session])
        UC12([Export register CSV])
        UC13([Read any session or audit log])
        UC14([Authenticate user])
        UC15([Validate token, enrolment and geofence])
    end

    Student --> UC1
    Student --> UC2
    Student --> UC3
    Student --> UC4
    Student --> UC5
    Lecturer --> UC6
    Lecturer --> UC7
    Lecturer --> UC8
    Lecturer --> UC9
    Lecturer --> UC10
    Lecturer --> UC11
    Lecturer --> UC12
    Admin --> UC13
    UC6 --> UC14
    UC1 --> UC15
    UC4 --> UC15
    UC14 --> Auth
    UC3 --> Location
```

### Use case descriptions

| ID | Use case | Precondition | Main flow | Failure paths |
|---|---|---|---|---|
| UC-01 | Scan attendance QR | Session is open and token unexpired | App parses URL, checks host/path/token shape, loads preview | Malformed link, expired/revoked token, closed session |
| UC-02 | Confirm roster identity | Student has a stored identity | Student enters username + registration number | Missing identity, mismatch, not enrolled |
| UC-03 | Share one location | Location permission granted | One high-accuracy foreground fix is captured | Permission denied, unavailable, timeout, poor accuracy |
| UC-04 | Receive receipt | Server accepted check-in | Server returns receipt code, course, time, distance | Duplicate, outside radius, stale location, rate limit |
| UC-05 | View history | At least one confirmed receipt | Room cache lists server-confirmed receipts | Empty state |
| UC-06 | Lecturer sign in | Valid staff account | Supabase Auth session + role guard | Wrong role, bad credentials, expired session |
| UC-07 | Create session | Lecturer owns an active course | Validate classroom, window, radius, accuracy | Invalid window, wrong owner, inactive classroom |
| UC-08 | Open session and issue QR | Draft session exists | Status becomes `open`; 43-char token issued | Already open, closed, outside start window |
| UC-09 | Refresh QR | Session is open | Old token revoked atomically, new token issued | Session closed, database failure |
| UC-10 | Monitor register | Lecturer owns session | Poll register every 15 s | Unauthorised, network error |
| UC-11 | Close session | Session is open | Status `closed`; active tokens revoked | Already closed |
| UC-12 | Export CSV | Lecturer owns session | Protected GET returns attachment | Unauthorised |
| UC-13 | Admin read/audit | Admin role | RLS permits all sessions; audit log readable | Non-admin denied |
| UC-14 | Authenticate | Account exists | Supabase Auth JWT | Invalid credentials |
| UC-15 | Validate attendance | Check-in request received | Validate payload, rate limit, identity, session, token, enrolment, location, distance, insert | Stable error code and no row |

---

## 3. Domain class diagram

This is the logical persistence model. The `Student`, `Lecturer` and `Admin` boxes are role specialisations of `Profile`; SQL implements the role as an enum rather than table inheritance.

```mermaid
classDiagram
    direction LR

    class Profile {
        +UUID id
        +String username
        +String displayName
        +String registrationNumber
        +String email
        +Role role
        +Boolean isActive
        +Boolean isStaff()
    }

    class Student
    class Lecturer
    class Admin

    class Course {
        +UUID id
        +String courseCode
        +String title
        +UUID lecturerId
        +Boolean isActive
    }

    class CourseEnrollment {
        +UUID id
        +UUID courseId
        +UUID studentId
        +String status
    }

    class Classroom {
        +UUID id
        +String name
        +String building
        +Double latitude
        +Double longitude
        +Int defaultRadiusM
        +Int maxAccuracyM
        +Boolean isActive
    }

    class ClassSession {
        +UUID id
        +UUID courseId
        +UUID classroomId
        +UUID createdBy
        +DateTime startsAt
        +DateTime endsAt
        +Int radiusM
        +Int maxAccuracyM
        +Int maxLocationAgeSeconds
        +SessionStatus status
        +DateTime openedAt
        +DateTime closedAt
        +Boolean isOpenAt(DateTime now)
        +Boolean accepts(Int reportedAccuracyM)
    }

    class QrToken {
        +UUID id
        +UUID sessionId
        +String tokenHash
        +DateTime expiresAt
        +DateTime revokedAt
        +UUID createdBy
        +Boolean isValid(DateTime now)
    }

    class Attendance {
        +UUID id
        +UUID sessionId
        +UUID studentId
        +DateTime checkedInAt
        +Decimal distanceM
        +Decimal accuracyM
        +DateTime locationCapturedAt
        +String method
        +AttendanceStatus status
        +String receiptCode
        +UUID idempotencyKey
    }

    class AuditLog {
        +UUID id
        +UUID actorId
        +String action
        +String entityType
        +UUID entityId
        +String reason
        +JSON metadata
        +DateTime createdAt
    }

    class RateLimit {
        +String key
        +DateTime windowStartedAt
        +Int count
        +DateTime updatedAt
    }

    Profile <|-- Student
    Profile <|-- Lecturer
    Profile <|-- Admin
    Lecturer "1" --> "0..*" Course : lectures
    Student "1" --> "0..*" CourseEnrollment : enrols
    Course "1" --> "0..*" CourseEnrollment : has
    Course "1" --> "0..*" ClassSession : schedules
    Classroom "1" --> "0..*" ClassSession : hosts
    ClassSession "1" --> "0..*" QrToken : issues
    ClassSession "1" --> "0..*" Attendance : records
    Student "1" --> "0..*" Attendance : checks in
    Profile "1" --> "0..*" AuditLog : acts
    Profile "1" --> "0..*" Course : created sessions
```

### Domain invariants

| Invariant | Enforcement |
|---|---|
| One attendance row per student per session | `UNIQUE (session_id, student_id)` |
| One receipt code | `UNIQUE (receipt_code)` |
| Session window is positive | `CHECK (ends_at > starts_at)` |
| Radius is 10–1000 m | `CHECK` on `class_sessions.radius_m` |
| Accuracy threshold is 5–250 m | `CHECK` on `class_sessions.max_accuracy_m` |
| Location age is 10–300 s | `CHECK` on `class_sessions.max_location_age_seconds` |
| QR token is unique | `UNIQUE (token_hash)` |
| One enrolment per course/student | `UNIQUE (course_id, student_id)` |
| Username is lowercase and unique | `CHECK` + `UNIQUE` |
| No coordinates in attendance | Columns are distance, accuracy and capture time only |

---

## 4. Android client class diagram

```mermaid
classDiagram
    direction TB

    class MainActivity {
        +onCreate(Bundle)
    }

    class ClassCheckApp {
        +container: AppContainer
        +onCreate()
    }

    class AppContainer {
        +attendanceRepository: AttendanceRepository
        +identityStore: IdentityStore
        +receiptRepository: ReceiptRepository
        +api: ClassCheckApi
    }

    class ClassCheckRoot {
        +ClassCheckRoot()
    }

    class CheckInViewModel {
        -sessionId: String
        -token: String
        +state: StateFlow
        +loadPreview()
        +clearSubmitError()
        +submit(fix: LocationFix)
    }

    class HomeViewModel {
        +state: StateFlow
        +refresh()
    }

    class IdentityViewModel {
        +state: StateFlow
        +save(username, registrationNumber)
    }

    class AttendanceRepository {
        +preview(sessionId, token)
        +checkIn(sessionId, token, username, registrationNumber, fix, idempotencyKey)
    }

    class ReceiptRepository {
        +observeAll()
        +save(receipt)
        +clear()
    }

    class IdentityStore {
        +identity: Flow
        +save(username, registrationNumber)
        +clear()
    }

    class ClassCheckApi {
        +preview(sessionId, token)
        +checkIn(request)
    }

    class LocationCapture {
        +hasLocationPermission(context)
        +captureCurrentLocation(context)
    }

    class CheckInLinkParser {
        +parse(raw: String) CheckInLink
    }

    class ReceiptEntity {
        +String attendanceId
        +String receiptCode
        +String courseCode
        +String checkedInAt
        +Double distanceM
        +String sessionId
        +Long savedAt
    }

    class ReceiptDao {
        +observeAll()
        +upsert(receipt)
        +clear()
    }

    class ClassCheckDatabase {
        +receiptDao()
    }

    class CheckInScreen
    class ScanScreen
    class HistoryScreen
    class IdentityScreen
    class HomeScreen
    class PrivacyScreen

    MainActivity --> ClassCheckApp
    ClassCheckApp --> AppContainer
    ClassCheckRoot --> CheckInScreen
    ClassCheckRoot --> ScanScreen
    ClassCheckRoot --> HistoryScreen
    ClassCheckRoot --> IdentityScreen
    ClassCheckRoot --> HomeScreen
    ClassCheckRoot --> PrivacyScreen
    CheckInScreen --> CheckInViewModel
    CheckInViewModel --> AttendanceRepository
    CheckInViewModel --> IdentityStore
    CheckInViewModel --> ReceiptRepository
    AttendanceRepository --> ClassCheckApi
    ReceiptRepository --> ReceiptDao
    ReceiptDao --> ClassCheckDatabase
    ClassCheckDatabase --> ReceiptEntity
    ScanScreen --> CheckInLinkParser
    CheckInScreen --> LocationCapture
```

### Android responsibilities

| Class | Layer | Responsibility |
|---|---|---|
| `MainActivity` | UI host | Sets Compose content and app container. |
| `ClassCheckApp` | Application | Creates the dependency container. |
| `AppContainer` | DI | Wires API, repositories and stores. |
| `ClassCheckRoot` | Navigation | Hosts the Compose `NavHost` and routes. |
| `CheckInScreen` | UI | Preview, identity, location rationale, submit, receipt/error. |
| `CheckInViewModel` | Presentation | State machine for preview and submission; calls repositories. |
| `AttendanceRepository` | Data | Maps API envelopes to `ApiResult`; maps DTOs to domain models. |
| `ReceiptRepository` | Data | Persists only server-confirmed receipts. |
| `IdentityStore` | Data | DataStore-backed username/registration cache. |
| `ClassCheckApi` | Remote | Retrofit endpoints for preview and check-in. |
| `LocationCapture` | Platform | One foreground high-accuracy fix; no polling. |
| `CheckInLinkParser` | Domain | Strict host/path/token validation. |
| `ReceiptEntity` / `ReceiptDao` / `ClassCheckDatabase` | Local | Room cache and history query. |

---

## 5. Backend logical class diagram

```mermaid
classDiagram
    direction LR

    class CheckInFunction {
        +handle(request) Response
    }

    class CreateSessionFunction {
        +handle(request) Response
    }

    class OpenSessionFunction {
        +handle(request) Response
    }

    class RefreshQrFunction {
        +handle(request) Response
    }

    class CloseSessionFunction {
        +handle(request) Response
    }

    class PreviewFunction {
        +handle(request) Response
    }

    class RegisterFunction {
        +handle(request) Response
    }

    class ExportCsvFunction {
        +handle(request) Response
    }

    class HttpHelpers {
        +ok(data, requestId, status)
        +respondError(error, requestId)
        +readJson(request)
        +preflight(request)
        +methodNotAllowed(requestId, allowed)
    }

    class Validation {
        +requireUuid(value, field)
        +requireTokenShape(value)
        +normalizeUsername(value)
        +normalizeRegistrationNumber(value)
        +validateLocation(value)
        +haversineMeters(lat1, lon1, lat2, lon2)
        +parseTimestamp(value, field)
        +requireInteger(value, field, min, max)
    }

    class QrService {
        +qrTtlSeconds() Int
        +buildQrUrl(sessionId, token) String
        +issueSessionToken(session, createdBy)
        +openDraftSession(session, actorId)
        +enforceRateLimit(key, limit, windowSeconds)
    }

    class SupabaseGateway {
        +dbSelect(table, query)
        +dbSelectOne(table, query)
        +dbInsert(table, row, select)
        +dbUpdate(table, filter, patch, select)
        +dbDelete(table, filter)
        +dbRpc(name, params)
        +requireStaff(request)
        +requireSessionAccess(sessionId, profile)
        +writeAudit(entry)
    }

    class RegisterService {
        +loadSessionRegister(session, profile)
    }

    CheckInFunction ..> HttpHelpers
    CheckInFunction ..> Validation
    CheckInFunction ..> QrService
    CheckInFunction ..> SupabaseGateway
    CreateSessionFunction ..> HttpHelpers
    CreateSessionFunction ..> QrService
    CreateSessionFunction ..> SupabaseGateway
    OpenSessionFunction ..> QrService
    RefreshQrFunction ..> QrService
    CloseSessionFunction ..> SupabaseGateway
    PreviewFunction ..> QrService
    RegisterFunction ..> RegisterService
    RegisterFunction ..> SupabaseGateway
    ExportCsvFunction ..> RegisterService
```

### Edge Function methods

| Function | Method | Auth | Responsibility |
|---|---|---|---|
| `create-session` | `POST` | Staff JWT | Validate course ownership, classroom, window, radius, accuracy; insert draft; optionally open and issue token. |
| `open-session` | `POST` | Staff JWT | Transition draft → open; issue initial token. |
| `refresh-session-qr` | `POST` | Staff JWT | Revoke active tokens and issue a new one atomically. |
| `close-session` | `POST` | Staff JWT | Transition open → closed; revoke active tokens; audit. |
| `get-session-preview` | `GET` | Public + valid token | Return minimal course/session summary only. |
| `check-in` | `POST` | Public + rate limit | Validate identity, enrolment, token, time, accuracy and distance; insert attendance. |
| `get-session-register` | `GET` | Staff JWT + ownership | Return register rows and counts without coordinates. |
| `export-session-csv` | `GET` | Staff JWT + ownership | Stream the register as a CSV attachment. |

### SQL RPC methods

| RPC | Signature | Security | Purpose |
|---|---|---|---|
| `consume_rate_limit` | `(text, integer, integer)` | `SECURITY DEFINER`; service role only | Atomic fixed-window rate-limit counter. |
| `issue_session_qr_token` | `(uuid, text, timestamptz, uuid)` | `SECURITY DEFINER`; service role only | Revoke previous tokens and insert the new hash in one transaction. |
| `record_attendance` | `(uuid, uuid, numeric, numeric, timestamptz, uuid)` | `SECURITY DEFINER`; service role only | Insert server-timed attendance, generate receipt, handle duplicate atomically. |
| `set_updated_at` | trigger | Internal | Maintain `profiles.updated_at`. |

---

## 6. Object diagram — one successful check-in

```mermaid
flowchart LR
    S["student : Profile<br/>id = s1<br/>username = demo.student01<br/>role = student"]
    C["course : Course<br/>code = MIU-SEN-301"]
    K["classroom : Classroom<br/>lat = venue fix<br/>lon = venue fix<br/>radius = 1000"]
    X["session : ClassSession<br/>status = open<br/>radius = 1000<br/>maxAccuracy = 250"]
    T["token : QrToken<br/>hash = 9f2c...<br/>expires = 07:34Z"]
    A["attendance : Attendance<br/>distance = 0 m<br/>accuracy = 10 m<br/>receipt = f19dfcec..."]
    E["enrolment : CourseEnrollment<br/>status = active"]

    S --> E
    C --> E
    C --> X
    K --> X
    X --> T
    S --> A
    X --> A
```

---

## 7. Sequence diagrams

### 7.1 Lecturer creates and opens a session

```mermaid
sequenceDiagram
    actor Lecturer
    participant Portal as Next.js Portal
    participant Edge as create-session
    participant DB as PostgreSQL
    participant QR as QrService

    Lecturer->>Portal: Submit course, classroom, time window, radius
    Portal->>Edge: POST /functions/v1/create-session (staff JWT)
    Edge->>DB: requireStaff(request)
    Edge->>DB: select course + classroom
    DB-->>Edge: ownership and active state
    Edge->>DB: insert class_sessions (status = draft)
    Edge->>QR: openDraftSession(session, actor)
    QR->>DB: update status = open
    QR->>DB: rpc issue_session_qr_token(hash, expiry)
    DB-->>QR: token id
    QR-->>Edge: raw token + qr_url
    Edge->>DB: writeAudit(session_created)
    Edge-->>Portal: 201 session_id, qr_url, expiry
    Portal-->>Lecturer: QR image + countdown
```

### 7.2 Student check-in — success

```mermaid
sequenceDiagram
    actor Student
    participant App as Android App
    participant GPS as Fused Location
    participant Edge as check-in
    participant DB as PostgreSQL

    Student->>App: Scan QR
    App->>App: CheckInLinkParser.parse(raw)
    App->>Edge: GET get-session-preview?session&token
    Edge->>DB: hash token + load session
    DB-->>Edge: open session summary
    Edge-->>App: course, lecturer, expiry
    Student->>App: Enter identity + tap Check in
    App->>GPS: getCurrentLocation(HIGH_ACCURACY)
    GPS-->>App: lat, lon, accuracy, time
    App->>Edge: POST check-in (token, identity, one fix, idempotency)
    Edge->>DB: rpc consume_rate_limit
    Edge->>DB: match active student by username + registration
    Edge->>DB: load session + token hash
    Edge->>DB: verify enrolment
    Edge->>Edge: validate age, accuracy, Haversine distance
    Edge->>DB: rpc record_attendance
    DB-->>Edge: receipt + server time
    Edge-->>App: 201 RECORDED
    App->>App: Room upsert(server-confirmed receipt)
    App-->>Student: Receipt code + distance
```

### 7.3 Student check-in — rejected outside radius

```mermaid
sequenceDiagram
    actor Student
    participant App as Android App
    participant Edge as check-in
    participant DB as PostgreSQL

    Student->>App: Submit check-in
    App->>Edge: POST check-in
    Edge->>DB: validate identity, token, session, enrolment
    DB-->>Edge: valid
    Edge->>Edge: haversineMeters(...) > radius_m
    Edge-->>App: 422 OUTSIDE_RADIUS
    App-->>Student: "Move closer and try again"
    Note over DB: No attendance row is written.
```

### 7.4 QR refresh

```mermaid
sequenceDiagram
    actor Lecturer
    participant Portal as Next.js Portal
    participant Edge as refresh-session-qr
    participant DB as PostgreSQL

    Lecturer->>Portal: Press Refresh code
    Portal->>Edge: POST refresh (staff JWT)
    Edge->>DB: requireSessionAccess
    Edge->>DB: rpc issue_session_qr_token
    DB->>DB: revoke all active tokens
    DB->>DB: insert new token hash
    DB-->>Edge: new token id
    Edge-->>Portal: raw token + new expiry
    Portal-->>Lecturer: New QR, old QR invalid
```

### 7.5 Lecturer register polling and CSV export

```mermaid
sequenceDiagram
    actor Lecturer
    participant Panel as LiveSessionPanel
    participant Route as Next.js route handler
    participant Edge as get-session-register
    participant DB as PostgreSQL

    loop Every 15 seconds while visible
        Panel->>Route: GET /api/sessions/{id}/register
        Route->>Edge: GET with staff JWT
        Edge->>DB: requireStaff + requireSessionAccess
        Edge->>DB: load roster, attendance, counts
        DB-->>Edge: rows without coordinates
        Edge-->>Route: register JSON
        Route-->>Panel: counts + rows
    end
    Lecturer->>Panel: Export CSV
    Panel->>Route: GET /api/sessions/{id}/export
    Route->>Edge: GET export-session-csv
    Edge-->>Route: text/csv attachment
    Route-->>Lecturer: download
```

---

## 8. Activity diagram — server check-in decision flow

```mermaid
flowchart TD
    A([POST /check-in]) --> B{Payload shape valid?}
    B -- No --> E1([400 INVALID_REQUEST])
    B -- Yes --> C{Rate limit allowed?}
    C -- No --> E2([429 RATE_LIMITED])
    C -- Yes --> D{Active student matches username + registration?}
    D -- No --> E3([403 IDENTITY_OR_ENROLMENT_INVALID])
    D -- Yes --> F{Session exists and open now?}
    F -- No --> E4([409 SESSION_CLOSED or 404])
    F -- Yes --> G{Token hash bound, unrevoked, unexpired?}
    G -- No --> E5([422 INVALID_OR_EXPIRED_QR])
    G -- Yes --> H{Student actively enrolled?}
    H -- No --> E3
    H -- Yes --> I{Location age acceptable?}
    I -- No --> E6([422 STALE_LOCATION])
    I -- Yes --> J{Accuracy within threshold?}
    J -- No --> E7([422 LOW_LOCATION_ACCURACY])
    J -- Yes --> K{Haversine distance within radius?}
    K -- No --> E8([422 OUTSIDE_RADIUS])
    K -- Yes --> L{Attendance row already exists?}
    L -- Yes --> E9([409 ALREADY_RECORDED])
    L -- No --> M([Insert attendance, return 201 RECORDED])
```

---

## 9. State machine — session and QR token

### Session lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft: create-session
    Draft --> Open: open-session / open_now
    Open --> Open: refresh-session-qr
    Open --> Closed: close-session
    Draft --> [*]: delete on failed open
    Closed --> [*]
```

| State | Allowed actions | Student check-in |
|---|---|---|
| `draft` | Open, delete if open fails | Rejected (`SESSION_CLOSED`) |
| `open` | Refresh QR, close, read register, export | Allowed while time window and token are valid |
| `closed` | Read register, export | Rejected (`SESSION_CLOSED`) |

### QR token lifecycle

```mermaid
stateDiagram-v2
    [*] --> Active: issue_session_qr_token
    Active --> Revoked: refresh or close
    Active --> Expired: expires_at <= now
    Revoked --> [*]
    Expired --> [*]
```

A token is usable only when `revoked_at IS NULL` **and** `expires_at > now()` **and** the parent session is `open` and inside its time window.

### Attendance lifecycle

```mermaid
stateDiagram-v2
    [*] --> Recorded: record_attendance created = true
    Recorded --> Displayed: receipt returned to client
    Displayed --> Cached: Room upsert
    Cached --> [*]
    [*] --> Rejected: validation failure
    Rejected --> [*]
```

---

## 10. Component diagram

```mermaid
flowchart TB
    subgraph Phone["Android phone"]
        UI["Compose UI<br/>Home / Scan / CheckIn / History"]
        VM["ViewModels"]
        REPO["Repositories"]
        LOCAL["Room + DataStore"]
        GPS["Fused Location Provider"]
        CAM["Code Scanner"]
    end

    subgraph Laptop["Laptop over local Wi-Fi"]
        NEXT["Next.js portal<br/>port 3000"]
        EDGE["Supabase Edge Functions<br/>port 55321"]
        AUTH["Supabase Auth"]
        PG["PostgreSQL + RLS"]
    end

    CAM --> UI
    UI --> VM
    VM --> REPO
    REPO --> LOCAL
    VM --> GPS
    REPO -->|HTTPS or private-LAN HTTP| EDGE
    UI -->|QR URL| NEXT
    NEXT --> EDGE
    NEXT --> AUTH
    EDGE --> PG
    AUTH --> PG
```

---

## 11. Deployment diagram — offline LAN demo

```mermaid
flowchart LR
    subgraph PhoneDevice["Student phone"]
        APK["ClassCheck debug APK"]
        PGPSS["Phone GPS"]
    end

    subgraph LaptopHost["Lecturer laptop (Windows)"]
        BROWSER["Chrome<br/>lecturer portal"]
        NODE["Next.js production server<br/>0.0.0.0:3000"]
        DOCKER["Docker Desktop"]
        KONG["Supabase Kong<br/>0.0.0.0:55321"]
        FUNCS["Edge runtime<br/>Deno functions"]
        DB["PostgreSQL<br/>classcheck"]
        WLS["Windows Location Services"]
    end

    subgraph Wifi["Same private Wi-Fi /24"]
        ROUTER["Wi-Fi access point"]
    end

    APK -->|HTTP + QR host allow-list| ROUTER
    BROWSER -->|HTTP| ROUTER
    ROUTER --> NODE
    ROUTER --> KONG
    NODE --> KONG
    KONG --> FUNCS
    FUNCS --> DB
    WLS --> NODE
    PGPSS --> APK
```

### Public HTTPS variant (not used for the offline demo)

```mermaid
flowchart LR
    PHONE["Phone"] -->|HTTPS| TUNNEL["Cloudflare quick tunnel"]
    TUNNEL --> PORTAL["Next.js portal"]
    PORTAL --> API["Supabase Edge API"]
    API --> DB["PostgreSQL"]
```

The offline runbook deliberately uses the LAN variant. Browser geolocation is blocked on plain-HTTP LAN origins by Chrome; the Android app is unaffected because it uses native GPS.

---

## 12. Package diagram

```mermaid
flowchart TB
    subgraph Android["com.classcheck.app"]
        A1["core"]
        A2["domain"]
        A3["data.remote"]
        A4["data.local"]
        A5["data.repository"]
        A6["location"]
        A7["feature.home"]
        A8["feature.identity"]
        A9["feature.scanner"]
        A10["feature.checkin"]
        A11["feature.history"]
        A12["feature.privacy"]
        A13["navigation"]
        A14["ui"]
    end

    subgraph Portal["lecturer-portal/src"]
        P1["app/(portal)"]
        P2["app/check-in"]
        P3["app/api/sessions"]
        P4["components"]
        P5["lib"]
        P6["lib/supabase"]
    end

    subgraph Backend["backend/supabase"]
        B1["functions/check-in"]
        B2["functions/create-session"]
        B3["functions/open-session"]
        B4["functions/refresh-session-qr"]
        B5["functions/close-session"]
        B6["functions/get-session-preview"]
        B7["functions/get-session-register"]
        B8["functions/export-session-csv"]
        B9["functions/_shared"]
        B10["migrations"]
        B11["seed.sql"]
    end

    A10 --> A5
    A5 --> A3
    A5 --> A4
    A9 --> A2
    A6 --> A10
    A13 --> A7
    A13 --> A8
    A13 --> A9
    A13 --> A10
    A13 --> A11
    A13 --> A12
    P1 --> P4
    P2 --> P4
    P3 --> P5
    P4 --> P5
    P5 --> P6
    B1 --> B9
    B2 --> B9
    B3 --> B9
    B4 --> B9
    B5 --> B9
    B6 --> B9
    B7 --> B9
    B8 --> B9
    B10 --> B9
    B11 --> B10
```

---

## 13. Entity-relationship diagram

```mermaid
erDiagram
    PROFILES {
        uuid id PK
        text username UK
        text display_name
        text registration_number UK
        text email UK
        app_role role
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    COURSES {
        uuid id PK
        text course_code UK
        text title
        uuid lecturer_id FK
        boolean is_active
        timestamptz created_at
    }

    COURSE_ENROLLMENTS {
        uuid id PK
        uuid course_id FK
        uuid student_id FK
        text status
        timestamptz created_at
    }

    CLASSROOMS {
        uuid id PK
        text name
        text building
        double latitude
        double longitude
        int default_radius_m
        int max_accuracy_m
        boolean is_active
        timestamptz created_at
    }

    CLASS_SESSIONS {
        uuid id PK
        uuid course_id FK
        uuid classroom_id FK
        uuid created_by FK
        timestamptz starts_at
        timestamptz ends_at
        int radius_m
        int max_accuracy_m
        int max_location_age_seconds
        session_status status
        timestamptz opened_at
        timestamptz closed_at
        timestamptz created_at
    }

    SESSION_QR_TOKENS {
        uuid id PK
        uuid session_id FK
        text token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        uuid created_by FK
        timestamptz created_at
    }

    ATTENDANCE {
        uuid id PK
        uuid session_id FK
        uuid student_id FK
        timestamptz checked_in_at
        numeric distance_m
        numeric accuracy_m
        timestamptz location_captured_at
        text method
        attendance_status status
        text receipt_code UK
        uuid idempotency_key
        timestamptz created_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        text action
        text entity_type
        uuid entity_id
        text reason
        jsonb metadata
        timestamptz created_at
    }

    RATE_LIMITS {
        text key PK
        timestamptz window_started_at
        int count
        timestamptz updated_at
    }

    PROFILES ||--o{ COURSES : lectures
    PROFILES ||--o{ COURSE_ENROLLMENTS : enrols
    COURSES ||--o{ COURSE_ENROLLMENTS : has
    COURSES ||--o{ CLASS_SESSIONS : schedules
    CLASSROOMS ||--o{ CLASS_SESSIONS : hosts
    PROFILES ||--o{ CLASS_SESSIONS : creates
    CLASS_SESSIONS ||--o{ SESSION_QR_TOKENS : issues
    PROFILES ||--o{ SESSION_QR_TOKENS : creates
    CLASS_SESSIONS ||--o{ ATTENDANCE : records
    PROFILES ||--o{ ATTENDANCE : checks_in
    PROFILES ||--o{ AUDIT_LOGS : acts
```

---

## 14. Methods and responsibilities

### 14.1 Validation methods (`backend/supabase/functions/_shared/validation.ts`)

| Method | Input | Output | Notes |
|---|---|---|---|
| `requireUuid` | value, field | UUID string | Rejects malformed IDs before SQL. |
| `requireTokenShape` | value | token string | Enforces 32–200 base64url characters. |
| `normalizeUsername` | value | lowercase username | Trims and validates allowed characters. |
| `normalizeRegistrationNumber` | value | normalized registration | Trims and length-checks. |
| `validateLocation` | object | `{latitude, longitude, accuracyM, capturedAt}` | Bounds latitude/longitude, accuracy ≥ 0, valid timestamp. |
| `haversineMeters` | lat1, lon1, lat2, lon2 | metres | Great-circle distance; server-side only. |
| `parseTimestamp` | value, field | `Date` | Rejects invalid/absent timestamps. |
| `requireInteger` | value, field, min, max | integer | Range-checked integers for radius/accuracy. |
| `sha256Hex` | string | hex digest | Token hashing and rate-limit keys. |

### 14.2 QR and rate-limit methods (`_shared/qr.ts`)

| Method | Responsibility |
|---|---|
| `qrTtlSeconds()` | Reads `QR_TOKEN_TTL_SECONDS`, clamps to 60–900 s, default 300. |
| `buildQrUrl(sessionId, token)` | Builds the public check-in URL from `CLASSCHECK_QR_BASE_URL` or the LAN fallback. |
| `issueSessionToken(session, createdBy)` | Generates a 32-byte token, hashes it, inserts via RPC, returns raw URL once. |
| `openDraftSession(session, actorId)` | Validates draft/window, updates to `open`, rolls back on token failure. |
| `enforceRateLimit(key, limit, windowSeconds)` | Calls `consume_rate_limit`; throws `RATE_LIMITED` when denied. |

### 14.3 Android methods

| Class | Method | Responsibility |
|---|---|---|
| `CheckInViewModel` | `loadPreview()` | Fetches the public session summary and updates UI state. |
| `CheckInViewModel` | `submit(fix)` | Validates stored identity, calls repository, saves receipt, updates state. |
| `CheckInViewModel` | `clearSubmitError()` | Dismisses a recoverable error. |
| `AttendanceRepository` | `preview()` | Maps preview DTO to `SessionPreview`. |
| `AttendanceRepository` | `checkIn()` | Maps location and identity to the API request; maps receipt. |
| `AttendanceRepository` | `request()` | Converts HTTP/envelope failures into typed `AppError`. |
| `ReceiptRepository` | `save()` / `observeAll()` / `clear()` | Cache only server-confirmed receipts. |
| `IdentityStore` | `save()` / `clear()` / `identity` | Persist roster identity in DataStore. |
| `LocationCapture` | `captureCurrentLocation()` | One high-accuracy foreground fix; handles permission/security errors. |
| `CheckInLinkParser` | `parse()` | Host allow-list, HTTPS-or-private-HTTP, exact `/check-in`, UUID/token patterns. |
| `CheckInLinkParser` | `isPrivateIpv4()` | Allows cleartext only for RFC1918 addresses already on the allow-list. |

### 14.4 Portal methods

| Module | Method | Responsibility |
|---|---|---|
| `lib/api.ts` | `fetchFunction()` | Adds anon key + staff JWT, parses the envelope, throws `ApiClientError`. |
| `lib/api.ts` | `fetchCsv()` | Authenticated CSV download with filename parsing. |
| `lib/checkin.ts` | `parseCheckInParams()` | Strict session/token query validation. |
| `lib/checkin.ts` | `validateIdentity()` | Client-side username/registration validation. |
| `lib/checkin.ts` | `maskRegistrationNumber()` | Privacy-safe display. |
| `lib/checkin.ts` | `getErrorCopy()` | Maps stable server codes to accessible recovery copy. |
| `lib/checkin.ts` | `geolocationErrorCode()` | Maps W3C geolocation errors to app codes. |
| `LiveSessionPanel` | `openSession()` / `refreshQr()` / `closeSession()` | Lecturer session controls. |
| `LiveSessionPanel` | `refreshRegister()` | 15-second register polling. |
| `CheckInFlow` | submit handler | Requests one browser fix, posts check-in, renders receipt/error. |
| `CreateSessionForm` | submit handler | Creates a session with validated fields. |

---

## 15. Object-oriented concepts used

| Concept | Where it appears | Why it matters |
|---|---|---|
| **Encapsulation** | `AttendanceRepository` hides HTTP/envelope details; `IdentityStore` hides DataStore keys; `QrService` hides token generation/hashing. | Callers cannot accidentally bypass validation or storage rules. |
| **Abstraction** | `ClassCheckApi` interface, repository interfaces, `LocationCapture` function, Edge Function boundaries. | UI depends on intent, not transport details. |
| **Inheritance / specialisation** | `Profile` → `Student`, `Lecturer`, `Admin` in the logical model; `Role` enum in SQL. | Role-specific capabilities without duplicating identity fields. |
| **Polymorphism** | `ApiResult.Success` / `ApiResult.Failure` handled uniformly; error copy lookup by code; role-based RLS policies. | One code path handles many concrete outcomes safely. |
| **Composition** | `ClassCheckApp` owns `AppContainer`; `CheckInViewModel` composes repositories; `ClassSession` composes tokens and attendance. | Lifecycle and dependencies are explicit. |
| **Dependency injection** | `AppContainer` constructs repositories and passes them into ViewModels via factories. | Testable, no Activity/Context leaks in ViewModels. |
| **Single Responsibility** | Validation, QR, HTTP, register loading and persistence are separate modules. | Security rules have one home. |
| **Repository pattern** | `AttendanceRepository`, `ReceiptRepository`, `IdentityStore`. | UI never talks to Retrofit/Room/DataStore directly. |
| **MVVM** | Compose screen → ViewModel → repository → API/local store. | State survives recomposition; UI is declarative. |
| **Immutable state** | `CheckInUiState` data class updated with `copy()`. | Predictable rendering and concurrency safety. |
| **Factory** | `CheckInViewModel.factory()` and `viewModelFactory`. | Correct dependencies per route. |
| **DTO / domain mapping** | `ApiEnvelope`, `SessionPreview`, `CheckInReceipt`, `ReceiptEntity`. | Transport shape does not leak into UI. |
| **Information hiding** | Preview returns no coordinates/roster; register returns no coordinates; attendance table has no lat/lon. | Privacy is enforced by the model, not only by UI. |
| **Fail-safe defaults** | Unknown errors map to `INTERNAL_ERROR`; unknown QR host rejected; RLS default-deny. | Security failures close rather than open. |

---

## 16. Lifecycle management

### 16.1 Android process and UI lifecycle

- `MainActivity` hosts a single Compose tree; `ClassCheckRoot` owns the `NavHost`.
- `CheckInViewModel` is scoped to the check-in route. It survives configuration changes and clears when the route leaves the back stack.
- `CheckInUiState` is a `StateFlow`; the screen collects it with lifecycle awareness, so no updates are delivered to a stopped screen.
- `viewModelScope` cancels in-flight preview/submit work when the ViewModel is cleared.
- The location capture is a `suspendCancellableCoroutine`; cancellation cancels the Fused Location request.
- Identity is persisted in DataStore; receipts in Room. Neither stores coordinates or the raw QR token.
- Process death: the route arguments (`sessionId`, `token`) are in the navigation back stack; the ViewModel reloads the preview. A completed attendance is recovered from the server/duplicate response, not by assuming the local state survived.

### 16.2 Session lifecycle

1. Lecturer creates a `draft` with a course, classroom, window, radius and accuracy threshold.
2. Opening moves it to `open` and issues the first QR token.
3. Refresh revokes all active tokens and inserts a new hash in one transaction.
4. Closing moves it to `closed` and revokes active tokens.
5. Check-in requires `status = open`, `starts_at <= now <= ends_at`, and a live token.

### 16.3 QR token lifecycle

- Generated from 32 random bytes (43-character base64url).
- Only the SHA-256 hash is stored.
- TTL is 300 s by default, clamped to 60–900 s and never beyond the session end.
- Refresh and close revoke old tokens.
- Expired, revoked, wrong-session and unknown tokens all return the same `INVALID_OR_EXPIRED_QR` code.

### 16.4 Attendance lifecycle

1. Client captures one fix with a timestamp.
2. Server validates age (≤ session maximum, default 60 s) and accuracy (≤ session maximum).
3. Server computes distance; no client-supplied distance is trusted.
4. `record_attendance` inserts with server time and a unique receipt.
5. Duplicate/concurrent submissions resolve to exactly one row.
6. The receipt is cached in Room only after the server confirms it.
7. Attendance rows retain rounded distance, accuracy and capture time; no coordinates.

### 16.5 Request lifecycle

- Every Edge Function creates a `request_id` for support without exposing internals.
- `preflight()` handles CORS; `methodNotAllowed()` returns a stable code.
- Errors are normalised by `respondError()`; stack traces and SQL errors never reach the client.
- The portal route handlers attach the staff JWT server-side; the anon key is public, the service-role key never leaves the Edge runtime.

---

## 17. Traceability matrix

| Requirement | Design element | Verification |
|---|---|---|
| QR token ≥ 128-bit, hashed at rest, 5-minute expiry | `QrToken`, `issue_session_qr_token`, `QrService` | `A5`, `Q8`, `Q4`–`Q14` |
| Geofence 10–1000 m | `ClassSession.radiusM`, `haversineMeters` | `C1`, `C8`, `C13` |
| Max accuracy 250 m | `ClassSession.maxAccuracyM` | `C7`, `C6` |
| Location age 60 s | `maxLocationAgeSeconds` | `C6` |
| Unique attendance | `UNIQUE (session_id, student_id)` | `C3`, `CC2`, `CC3` |
| Role checks / RLS | `requireStaff`, `requireSessionAccess`, policies | `A1`–`A8`, `R6`–`R8`, `L1`–`L6` |
| No coordinate storage | Attendance schema | `H1`, `H2`, `R3` |
| Accessible UI states | `CheckInFlow`, `LiveSessionPanel`, error copy | Playwright 8/8, Vitest 23/23 |
| Offline LAN demo | `start-local.ps1`, LAN APK | Full startup + `-Probe` 201 |
| Server-authoritative attendance | Edge Functions + SQL RPC | All check-in tests |

---

## 18. Diagram rendering note

All diagrams above are Mermaid and render directly on GitHub, GitLab, Obsidian and VS Code with a Mermaid extension. If a diagram does not render, copy the fenced block into <https://mermaid.live> and check the reported line; the source is intentionally kept in the repository rather than exported as an opaque image.

**Rendering check (1 December 2026):** all 23 Mermaid diagrams across `UML_AND_OOP.md`, `ARCHITECTURE.md` and `PROJECT_REPORT.md` were parsed and rendered with Mermaid 11 in headless Chrome. Result: **23/23 rendered, 0 failures.**
