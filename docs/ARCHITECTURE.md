# System Architecture — ClassCheck

## 1. System context

The system has three user-facing surfaces that share one backend:
- Native Android app for student scanning, location and receipt history.
- Responsive Next.js lecturer portal and student web fallback.
- Supabase backend for authentication, data, server-side rules and persistence.

## 2. Context diagram

```mermaid
flowchart LR
  S[Student] -->|scan QR / enter identity| A[Android app]
  S -->|phone camera opens URL| W[Student web check-in]
  L[Lecturer] --> P[Lecturer portal]
  A -->|HTTPS JSON| E[Supabase Edge Functions]
  W -->|HTTPS JSON| E
  P -->|Auth + HTTPS| E
  E --> DB[(Supabase PostgreSQL)]
  A -->|receipt cache| R[(Room local database)]
  A --> D[(DataStore preferences)]
```

## 3. QR-to-check-in route

```mermaid
flowchart TD
  L[Lecturer creates and opens session] --> T[Backend generates random QR token]
  T --> Q[Portal renders HTTPS QR URL]
  Q --> SC{How does student scan?}
  SC -->|Android app scanner| APP[Parse allow-listed URL]
  SC -->|Phone camera| WEB[Responsive /check-in web route]
  APP --> PRE[Resolve session preview]
  WEB --> PRE
  PRE --> ID[Enter username + registration number]
  ID --> LOC[Explain and request one location fix]
  LOC --> SUB[Submit token + identity + location metadata]
  SUB --> VAL[Backend validates all rules]
  VAL -->|valid| WRITE[(Atomic attendance insert)]
  VAL -->|invalid| ERR[Stable rejection code]
  WRITE --> OK[Server-confirmed receipt]
```

## 4. Component responsibilities

| Component | Responsibility | Must not do |
|---|---|---|
| Android Compose UI | Collect inputs, render state, request permissions, show scanner and results | Decide final attendance or store privileged secrets |
| ViewModels | Coordinate UI state and use cases; survive configuration changes | Hold Activity references or do blocking I/O |
| Repository | Abstract API and local receipt sources | Bypass server validation |
| QR parser | Validate expected URL and extract opaque token/session ID | Open arbitrary QR URLs or trust token contents |
| Location provider | Obtain one fresh foreground fix + accuracy + timestamp | Poll continuously or run in background |
| Next.js portal | Lecturer screens and browser check-in fallback | Expose service role key or rely only on client-side role checks |
| Edge Functions | Authenticate/authorise, validate business rules, execute privileged DB operations | Trust client-supplied `present`, distance, role or ownership |
| PostgreSQL | Persist profiles, courses, sessions, tokens and attendance | Expose every row to any authenticated client |

## 5. Android architecture

Use MVVM with a simple layered structure:

`Compose Screen -> ViewModel -> UseCase -> Repository -> Retrofit API / Room`

Suggested packages:
- `core/network`: Retrofit, interceptors, API result wrapper.
- `core/model`: shared domain types and error codes.
- `data/remote`: DTOs and API service interfaces.
- `data/local`: Room database, DAOs and receipt entity.
- `data/repository`: repository implementations.
- `domain`: use cases, validators, Haversine helper for display/test only (server remains authoritative).
- `feature/identity`, `feature/home`, `feature/scanner`, `feature/session`, `feature/checkin`, `feature/history`, `feature/privacy`.
- `location`: Fused Location Provider adapter and permission state.
- `navigation`: typed navigation destinations and deep-link handling.

## 6. Web architecture

Use Next.js App Router with clear route groups:
- `(public)/check-in` — session summary, identity form, geolocation and result.
- `(auth)/login` — lecturer login.
- `(lecturer)/dashboard` — protected overview.
- `(lecturer)/sessions/new` — session creation.
- `(lecturer)/sessions/[id]` — live QR and register.
- API client module — typed requests to Supabase Edge Functions.

Protect server routes using Supabase Auth session validation and a server-side profile role check. UI hiding is not an authorization control.

## 7. Backend design

Use Edge Functions for all sensitive operations. Recommended function names:
- `create-session`
- `open-session`
- `refresh-session-qr`
- `close-session`
- `get-session-preview`
- `check-in`
- `get-session-register`
- `export-session-csv`
- `override-attendance` (P1)

Each function validates input and returns a stable JSON envelope. Lecturer functions require Supabase Auth and verify profile role + course assignment. Public student check-in is a narrowly scoped function with rate limiting and no broad database read permissions.

## 8. QR token model

QR payload example (replace host with configured deployment host):

`https://classcheck.example/check-in?session=<SESSION_UUID>&token=<OPAQUE_RANDOM_TOKEN>`

Token requirements:
- Generate securely on server with >=128 bits entropy.
- Store SHA-256 hash, not raw token.
- Scope token to one session.
- 5-minute default expiry.
- Revoke old token during refresh.
- Validate parent session remains open and current time remains inside session window.
- Keep token out of analytics and logs.

## 9. Location and distance

The mobile client obtains a one-time foreground fix after informed user action. The web fallback uses browser geolocation over HTTPS. Request includes latitude, longitude, accuracy in metres and captured-at timestamp. The backend validates coordinate bounds and timestamp age, checks accuracy threshold, and calculates Haversine distance from the classroom coordinates.

Haversine formula:

```text
R = 6371000 metres
dLat = radians(lat2 - lat1)
dLon = radians(lon2 - lon1)
a = sin(dLat/2)^2 + cos(radians(lat1))*cos(radians(lat2))*sin(dLon/2)^2
c = 2 * atan2(sqrt(a), sqrt(1-a))
distance = R * c
```

Accept only when `distance <= configured_radius_m` and `accuracy_m <= max_accuracy_m`, with a fresh location timestamp. GPS is a proximity signal, not proof of identity or a guarantee against spoofing. Indoor accuracy may degrade; provide retry and lecturer review rather than silently accepting low-quality data.

## 10. Data flow / sequence

```mermaid
sequenceDiagram
  participant L as Lecturer Portal
  participant E as Edge Function
  participant DB as PostgreSQL
  participant S as Student App/Web
  L->>E: Create/open session
  E->>DB: Verify lecturer/course; create session
  E->>DB: Store hash of random QR token + expiry
  E-->>L: Session + raw token once
  L-->>S: Display QR URL
  S->>E: Get session preview
  E->>DB: Read minimal session summary + active token state
  E-->>S: Session/course preview
  S->>S: Collect username, registration number, one location fix
  S->>E: Submit check-in payload
  E->>DB: Verify session, token, roster, enrolment
  E->>E: Validate freshness, accuracy and Haversine distance
  E->>DB: Insert attendance atomically
  DB-->>E: Created or unique conflict
  E-->>S: Server-confirmed receipt or rejection
```

## 11. Failure and offline behaviour

- Do not queue an attendance submission for later and then mark it present automatically. The location/time/session validity may change.
- If network fails before server confirmation, show `NOT_SUBMITTED` and allow retry while the session remains open.
- If the server response is lost after a possible insert, retry with an idempotency key or query the user's check-in status so the client does not create duplicates or claim failure incorrectly.
- Use unique session/student constraint as final duplicate guard.
- Keep a local receipt only after confirmed success.

## 12. Deployment topology

- Android APK installed on demo/test devices.
- Next.js portal hosted on HTTPS platform selected by the team.
- Supabase hosted project or local Supabase stack.
- Configure real check-in host, Android App Links `assetlinks.json` and domain verification only after owning the domain. If no domain is available, web fallback remains functional and Android in-app scanner remains usable.
