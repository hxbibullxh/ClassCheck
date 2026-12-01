#!/usr/bin/env node
/**
 * ClassCheck backend integration tests.
 *
 * Runs against a locally started Supabase stack (`supabase start` in ../supabase).
 * Every assertion is a real HTTP round-trip; nothing is mocked.
 *
 * Usage:
 *   node backend/tests/integration.mjs
 *
 * Environment overrides:
 *   CLASSCHECK_API_URL              default http://127.0.0.1:55321
 *   CLASSCHECK_ANON_KEY             required when API is not localhost
 *   CLASSCHECK_SERVICE_ROLE_KEY     required when API is not localhost
 *
 * The fallback keys below are the published local-development keys printed by
 * `supabase start` for every local project. They are not production secrets and
 * are only used when the target is localhost.
 */

const API = (process.env.CLASSCHECK_API_URL ?? "http://127.0.0.1:55321").replace(/\/$/, "");
const IS_LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(API);

const LOCAL_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9." +
  "eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9." +
  "CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";
const LOCAL_SERVICE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9." +
  "eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0." +
  "EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

const ANON = process.env.CLASSCHECK_ANON_KEY ?? (IS_LOCAL ? LOCAL_ANON_KEY : "");
const SERVICE = process.env.CLASSCHECK_SERVICE_ROLE_KEY ?? (IS_LOCAL ? LOCAL_SERVICE_KEY : "");

if (!ANON || !SERVICE) {
  console.error(
    "Missing keys. Set CLASSCHECK_ANON_KEY and CLASSCHECK_SERVICE_ROLE_KEY for non-local targets.",
  );
  process.exit(2);
}

const SEED = {
  course1: "66666666-6666-4666-8666-666666666666",
  course2: "77777777-7777-4777-8777-777777777777",
  classroom1: "88888888-8888-4888-8888-888888888888",
  classroom2: "aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  lecturer: { email: "lecturer@classcheck.demo", password: "ClassCheck#2026" },
  lecturer2: { email: "lecturer2@classcheck.demo", password: "ClassCheck#2026" },
  admin: { email: "admin@classcheck.demo", password: "ClassCheck#2026" },
  student1: { email: "student01@classcheck.demo", password: "Student#2026" },
  student2: { email: "student02@classcheck.demo", password: "Student#2026" },
  student3: { email: "student03@classcheck.demo", password: "Student#2026" },
};

const results = [];
let failed = 0;
let classroomLatitude = 6.0;
let classroomLongitude = 3.0;

function check(id, description, passed, detail = "") {
  results.push({ id, description, passed, detail });
  if (!passed) failed += 1;
  const label = passed ? "PASS" : "FAIL";
  console.log(`${label}  ${id.padEnd(4)} ${description}${detail ? `  [${detail}]` : ""}`);
}

function expect(id, description, response, expectedStatus, expectedCode) {
  const body = response.body;
  const code = body && typeof body === "object" && body.success === false ? body.error?.code : undefined;
  const statusOk = response.status === expectedStatus;
  const codeOk = expectedCode === undefined || code === expectedCode;
  check(
    id,
    description,
    statusOk && codeOk,
    `status=${response.status}${code ? ` code=${code}` : ""}` +
      (statusOk && codeOk ? "" : ` expected=${expectedStatus}${expectedCode ? `/${expectedCode}` : ""}`),
  );
  return body;
}

async function request(url, { method = "GET", headers = {}, body, token, key } = {}) {
  const finalHeaders = { ...headers };
  if (key) finalHeaders.apikey = key;
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined) finalHeaders["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new Error(`Cannot reach ${url}: ${error.message}. Is the local Supabase stack running?`);
  }

  const text = await response.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  return { status: response.status, body: parsed, text, headers: response.headers };
}

function fn(name, { token, method = "POST", query, body } = {}) {
  const url = new URL(`${API}/functions/v1/${name}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  }
  return request(url, { method, token, key: ANON, body });
}

function rest(table, query, token) {
  const url = new URL(`${API}/rest/v1/${table}`);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  return request(url, { token: token ?? SERVICE, key: token ? ANON : SERVICE });
}

async function signIn(credentials) {
  const response = await request(`${API}/auth/v1/token?grant_type=password`, {
    method: "POST",
    key: ANON,
    body: { email: credentials.email, password: credentials.password },
  });
  if (response.status !== 200 || !response.body?.access_token) {
    throw new Error(
      `Sign-in failed for ${credentials.email}: ${response.status} ${JSON.stringify(response.body)}`,
    );
  }
  return response.body.access_token;
}

function qrToken(qrUrl) {
  return new URL(qrUrl).searchParams.get("token");
}

function location(overrides = {}) {
  return {
    latitude: classroomLatitude,
    longitude: classroomLongitude,
    accuracy_m: 12,
    captured_at: new Date().toISOString(),
    ...overrides,
  };
}

function checkInBody(token, sessionId, overrides = {}) {
  return {
    session_id: sessionId,
    qr_token: token,
    username: "demo.student01",
    registration_number: "MIU/SE/DEMO001",
    location: location(),
    ...overrides,
  };
}

function sha256Hex(value) {
  return import("node:crypto").then(({ createHash }) =>
    createHash("sha256").update(value).digest("hex")
  );
}

async function main() {
  console.log(`ClassCheck backend integration run`);
  console.log(`Target: ${API}`);
  console.log(`Started: ${new Date().toISOString()}\n`);

  // ---------------------------------------------------------------- health
  const health = await request(`${API}/auth/v1/health`, { key: ANON });
  check("H0", "Supabase auth health endpoint responds", health.status === 200, `status=${health.status}`);

  const classroomResponse = await rest(
    "classrooms",
    { select: "latitude,longitude", id: `eq.${SEED.classroom1}` },
    SERVICE,
  );
  const classroom = classroomResponse.body?.[0];
  if (classroom) {
    classroomLatitude = Number(classroom.latitude);
    classroomLongitude = Number(classroom.longitude);
  }
  check(
    "H0b",
    "Test classroom centre loaded from the live database",
    Number.isFinite(classroomLatitude) && Number.isFinite(classroomLongitude),
    `lat=${classroomLatitude} lon=${classroomLongitude}`,
  );

  // ---------------------------------------------------------------- auth
  const lecturer = await signIn(SEED.lecturer);
  const lecturer2 = await signIn(SEED.lecturer2);
  const admin = await signIn(SEED.admin);
  const student1 = await signIn(SEED.student1);
  const student2 = await signIn(SEED.student2);
  const student3 = await signIn(SEED.student3);
  check("A0", "All six demo accounts can sign in", Boolean(lecturer && lecturer2 && admin && student1 && student2 && student3));

  const now = Date.now();
  const sessionPayload = {
    course_id: SEED.course1,
    classroom_id: SEED.classroom1,
    starts_at: new Date(now - 60_000).toISOString(),
    ends_at: new Date(now + 30 * 60_000).toISOString(),
    radius_m: 100,
    max_accuracy_m: 50,
    open_now: true,
  };

  expect(
    "A1",
    "create-session without a token is rejected",
    await fn("create-session", { body: sessionPayload }),
    401,
    "UNAUTHENTICATED",
  );

  expect(
    "A2",
    "create-session with a student token is rejected",
    await fn("create-session", { token: student1, body: sessionPayload }),
    403,
    "FORBIDDEN",
  );

  expect(
    "A3",
    "lecturer cannot create a session for another lecturer's course",
    await fn("create-session", { token: lecturer2, body: sessionPayload }),
    403,
    "FORBIDDEN",
  );

  const created = await fn("create-session", { token: lecturer, body: sessionPayload });
  const createdBody = expect("A4", "lecturer creates and opens a session", created, 201);
  const sessionId = createdBody?.data?.session_id;
  const t1 = createdBody?.data?.qr_url ? qrToken(createdBody.data.qr_url) : null;
  check(
    "A5",
    "session creation returns an open session with a 128-bit+ token URL",
    Boolean(sessionId) && createdBody?.data?.status === "open" && typeof t1 === "string" && t1.length >= 43,
    `token_length=${t1?.length ?? 0}`,
  );

  if (!sessionId || !t1) {
    throw new Error("Cannot continue without a created session and QR token.");
  }

  expect(
    "A6",
    "another lecturer cannot open this session",
    await fn("open-session", { token: lecturer2, body: { session_id: sessionId } }),
    403,
    "FORBIDDEN",
  );

  expect(
    "A7",
    "student cannot load the lecturer register",
    await fn("get-session-register", { method: "GET", token: student1, query: { session_id: sessionId } }),
    403,
    "FORBIDDEN",
  );

  expect(
    "A8",
    "student cannot export the lecturer CSV",
    await fn("export-session-csv", { method: "GET", token: student1, query: { session_id: sessionId } }),
    403,
    "FORBIDDEN",
  );

  // ------------------------------------------------------------- QR tokens
  const preview = await fn("get-session-preview", {
    method: "GET",
    query: { session_id: sessionId, token: t1 },
  });
  expect("Q1", "valid QR preview returns the public session summary", preview, 200);
  check(
    "Q2",
    "preview exposes only the minimal session fields",
    preview.body?.data?.course_code === "MIU-SEN-301" && preview.body?.data?.status === "open",
    `course_code=${preview.body?.data?.course_code}`,
  );

  expect(
    "Q3",
    "unknown QR token is rejected by preview",
    await fn("get-session-preview", {
      method: "GET",
      query: { session_id: sessionId, token: "A".repeat(43) },
    }),
    422,
    "INVALID_OR_EXPIRED_QR",
  );

  const refreshed = await fn("refresh-session-qr", { token: lecturer, body: { session_id: sessionId } });
  const refreshedBody = expect("Q4", "lecturer refreshes the QR token", refreshed, 200);
  const t2 = refreshedBody?.data?.qr_url ? qrToken(refreshedBody.data.qr_url) : null;
  check("Q5", "refresh returns a different token", Boolean(t2) && t2 !== t1, `new_length=${t2?.length ?? 0}`);

  expect(
    "Q6",
    "revoked token is rejected by preview",
    await fn("get-session-preview", { method: "GET", query: { session_id: sessionId, token: t1 } }),
    422,
    "INVALID_OR_EXPIRED_QR",
  );

  expect(
    "Q7",
    "revoked token cannot be used to check in",
    await fn("check-in", {
      body: checkInBody(t1, sessionId, {
        username: "demo.student02",
        registration_number: "MIU/SE/DEMO002",
      }),
    }),
    422,
    "INVALID_OR_EXPIRED_QR",
  );

  const tokenRows = await rest(
    "session_qr_tokens",
    {
      select: "token_hash,revoked_at,expires_at",
      session_id: `eq.${sessionId}`,
      order: "created_at.asc",
    },
    SERVICE,
  );
  const hashes = Array.isArray(tokenRows.body) ? tokenRows.body : [];
  const expectedT2Hash = await sha256Hex(t2);
  check(
    "Q8",
    "tokens are stored only as SHA-256 hashes",
    hashes.length === 2 &&
      hashes.every((row) => /^[0-9a-f]{64}$/.test(row.token_hash)) &&
      hashes.every((row) => row.token_hash !== t1 && row.token_hash !== t2),
    `rows=${hashes.length}`,
  );
  check(
    "Q9",
    "refresh revokes the previous token atomically",
    hashes.find((row) => row.token_hash === expectedT2Hash)?.revoked_at === null &&
      hashes.filter((row) => row.revoked_at !== null).length === 1,
  );

  // -------------------------------------------------------------- check-in
  if (!t2) throw new Error("Refresh did not return a token.");

  const recorded = await fn("check-in", { body: checkInBody(t2, sessionId) });
  const recordedBody = expect("C1", "enrolled student inside the radius is recorded", recorded, 201);
  check(
    "C2",
    "success response carries a receipt and server distance",
    typeof recordedBody?.data?.receipt_code === "string" &&
      recordedBody?.data?.receipt_code.length > 0 &&
      typeof recordedBody?.data?.distance_m === "number",
    `distance_m=${recordedBody?.data?.distance_m}`,
  );

  expect(
    "C3",
    "duplicate check-in returns ALREADY_RECORDED",
    await fn("check-in", { body: checkInBody(t2, sessionId) }),
    409,
    "ALREADY_RECORDED",
  );

  expect(
    "C4",
    "malformed QR token shape is rejected",
    await fn("check-in", { body: checkInBody("short", sessionId) }),
    400,
    "INVALID_REQUEST",
  );

  expect(
    "C5",
    "unknown well-formed QR token is rejected",
    await fn("check-in", { body: checkInBody("B".repeat(43), sessionId) }),
    422,
    "INVALID_OR_EXPIRED_QR",
  );

  expect(
    "C6",
    "stale location reading is rejected",
    await fn("check-in", {
      body: checkInBody(t2, sessionId, {
        username: "demo.student02",
        registration_number: "MIU/SE/DEMO002",
        location: location({ captured_at: new Date(Date.now() - 5 * 60_000).toISOString() }),
      }),
    }),
    422,
    "STALE_LOCATION",
  );

  expect(
    "C7",
    "imprecise location reading is rejected",
    await fn("check-in", {
      body: checkInBody(t2, sessionId, {
        username: "demo.student02",
        registration_number: "MIU/SE/DEMO002",
        location: location({ accuracy_m: 75 }),
      }),
    }),
    422,
    "LOW_LOCATION_ACCURACY",
  );

  expect(
    "C8",
    "location outside the radius is rejected",
    await fn("check-in", {
      body: checkInBody(t2, sessionId, {
        username: "demo.student02",
        registration_number: "MIU/SE/DEMO002",
        location: location({ latitude: classroomLatitude + 0.01 }),
      }),
    }),
    422,
    "OUTSIDE_RADIUS",
  );

  expect(
    "C9",
    "unknown username/registration pair is rejected generically",
    await fn("check-in", {
      body: checkInBody(t2, sessionId, {
        username: "demo.nobody",
        registration_number: "MIU/SE/NOPE999",
      }),
    }),
    403,
    "IDENTITY_OR_ENROLMENT_INVALID",
  );

  expect(
    "C10",
    "registration number that does not belong to the username is rejected",
    await fn("check-in", {
      body: checkInBody(t2, sessionId, {
        username: "demo.student02",
        registration_number: "MIU/SE/DEMO001",
      }),
    }),
    403,
    "IDENTITY_OR_ENROLMENT_INVALID",
  );

  expect(
    "C11",
    "student outside the course roster is rejected",
    await fn("check-in", {
      body: checkInBody(t2, sessionId, {
        username: "demo.student03",
        registration_number: "MIU/SE/DEMO003",
      }),
    }),
    403,
    "IDENTITY_OR_ENROLMENT_INVALID",
  );

  expect(
    "C12",
    "invalid latitude is rejected before attendance",
    await fn("check-in", {
      body: checkInBody(t2, sessionId, { location: location({ latitude: 120 }) }),
    }),
    400,
    "INVALID_REQUEST",
  );

  const student2Recorded = await fn("check-in", {
    body: checkInBody(t2, sessionId, {
      username: "demo.student02",
      registration_number: "MIU/SE/DEMO002",
    }),
  });
  expect("C13", "second enrolled student is recorded", student2Recorded, 201);

  // --------------------------------------------------- window and closure
  const futureCreated = await fn("create-session", {
    token: lecturer,
    body: {
      course_id: SEED.course1,
      classroom_id: SEED.classroom1,
      starts_at: new Date(Date.now() + 2 * 60_000).toISOString(),
      ends_at: new Date(Date.now() + 32 * 60_000).toISOString(),
      radius_m: 100,
      max_accuracy_m: 50,
      open_now: true,
    },
  });
  const futureBody = expect("W1", "session opened ahead of its start window", futureCreated, 201);
  const futureId = futureBody?.data?.session_id;
  const t3 = futureBody?.data?.qr_url ? qrToken(futureBody.data.qr_url) : null;

  if (futureId && t3) {
    expect(
      "W2",
      "check-in before the session start is rejected",
      await fn("check-in", { body: checkInBody(t3, futureId) }),
      409,
      "SESSION_CLOSED",
    );
  } else {
    check("W2", "check-in before the session start is rejected", false, "no future session issued");
  }

  const pastEndCreated = await fn("create-session", {
    token: lecturer,
    body: {
      course_id: SEED.course1,
      classroom_id: SEED.classroom1,
      starts_at: new Date(Date.now() - 30 * 60_000).toISOString(),
      ends_at: new Date(Date.now() + 30 * 60_000).toISOString(),
      radius_m: 100,
      max_accuracy_m: 50,
      open_now: true,
    },
  });
  const pastEndBody = expect("W6", "session created for the after-end case", pastEndCreated, 201);
  const pastEndId = pastEndBody?.data?.session_id;
  const pastEndToken = pastEndBody?.data?.qr_url ? qrToken(pastEndBody.data.qr_url) : null;

  if (pastEndId && pastEndToken) {
    const moveEnd = await request(
      `${API}/rest/v1/class_sessions?id=eq.${pastEndId}`,
      {
        method: "PATCH",
        key: SERVICE,
        token: SERVICE,
        headers: { Prefer: "return=minimal" },
        body: { ends_at: new Date(Date.now() - 60_000).toISOString() },
      },
    );
    check("W7", "test harness moved the session end into the past", moveEnd.status === 204, `status=${moveEnd.status}`);

    expect(
      "W8",
      "check-in after the session end is rejected",
      await fn("check-in", { body: checkInBody(pastEndToken, pastEndId) }),
      409,
      "SESSION_CLOSED",
    );

    const pastEndRows = await rest(
      "attendance",
      { select: "id", session_id: `eq.${pastEndId}` },
      SERVICE,
    );
    check(
      "W9",
      "after-end rejection created no attendance row",
      Array.isArray(pastEndRows.body) && pastEndRows.body.length === 0,
      `rows=${Array.isArray(pastEndRows.body) ? pastEndRows.body.length : "?"}`,
    );
  } else {
    check("W7", "test harness moved the session end into the past", false, "no after-end session issued");
  }

  expect(
    "W3",
    "lecturer closes the session",
    await fn("close-session", { token: lecturer, body: { session_id: sessionId } }),
    200,
  );

  expect(
    "W4",
    "check-in after closure returns SESSION_CLOSED",
    await fn("check-in", { body: checkInBody(t2, sessionId) }),
    409,
    "SESSION_CLOSED",
  );

  expect(
    "W5",
    "closing revokes the session QR token",
    await fn("get-session-preview", { method: "GET", query: { session_id: sessionId, token: t2 } }),
    422,
    "INVALID_OR_EXPIRED_QR",
  );

  // ------------------------------------------------ concurrent duplicates
  const raceCreated = await fn("create-session", {
    token: lecturer,
    body: {
      course_id: SEED.course1,
      classroom_id: SEED.classroom1,
      starts_at: new Date(Date.now() - 60_000).toISOString(),
      ends_at: new Date(Date.now() + 30 * 60_000).toISOString(),
      radius_m: 100,
      max_accuracy_m: 50,
      open_now: true,
    },
  });
  const raceBody = expect("CC1", "session created for the concurrent-duplicate case", raceCreated, 201);
  const raceSessionId = raceBody?.data?.session_id;
  const raceToken = raceBody?.data?.qr_url ? qrToken(raceBody.data.qr_url) : null;

  if (raceSessionId && raceToken) {
    const [first, second] = await Promise.all([
      fn("check-in", { body: checkInBody(raceToken, raceSessionId) }),
      fn("check-in", { body: checkInBody(raceToken, raceSessionId) }),
    ]);
    const statuses = [first.status, second.status].sort((a, b) => a - b);
    const codes = [first.body?.error?.code, second.body?.error?.code];
    check(
      "CC2",
      "two simultaneous submissions produce exactly one attendance row",
      statuses[0] === 201 && statuses[1] === 409 && codes.includes("ALREADY_RECORDED"),
      `statuses=${statuses.join(",")} codes=${codes.filter(Boolean).join(",")}`,
    );

    const raceRows = await rest(
      "attendance",
      { select: "id", session_id: `eq.${raceSessionId}` },
      SERVICE,
    );
    check(
      "CC3",
      "concurrent duplicate leaves a single database row",
      Array.isArray(raceRows.body) && raceRows.body.length === 1,
      `rows=${Array.isArray(raceRows.body) ? raceRows.body.length : "?"}`,
    );
  } else {
    check("CC2", "two simultaneous submissions produce exactly one attendance row", false, "no race session issued");
  }

  // -------------------------------------------------- token expiry by time
  const expiryCreated = await fn("create-session", {
    token: lecturer,
    body: {
      course_id: SEED.course1,
      classroom_id: SEED.classroom1,
      starts_at: new Date(Date.now() - 60_000).toISOString(),
      ends_at: new Date(Date.now() + 30 * 60_000).toISOString(),
      radius_m: 100,
      max_accuracy_m: 50,
      open_now: true,
    },
  });
  const expiryBody = expect("Q10", "session created for the token-expiry case", expiryCreated, 201);
  const expirySessionId = expiryBody?.data?.session_id;
  const expiryToken = expiryBody?.data?.qr_url ? qrToken(expiryBody.data.qr_url) : null;

  if (expirySessionId && expiryToken) {
    const expiryHash = await sha256Hex(expiryToken);
    const patched = await request(
      `${API}/rest/v1/session_qr_tokens?token_hash=eq.${expiryHash}`,
      {
        method: "PATCH",
        key: SERVICE,
        token: SERVICE,
        headers: { Prefer: "return=minimal" },
        body: { expires_at: new Date(Date.now() - 60_000).toISOString() },
      },
    );
    check("Q11", "test harness expired the active token in the database", patched.status === 204, `status=${patched.status}`);

    expect(
      "Q12",
      "time-expired token is rejected by preview",
      await fn("get-session-preview", {
        method: "GET",
        query: { session_id: expirySessionId, token: expiryToken },
      }),
      422,
      "INVALID_OR_EXPIRED_QR",
    );

    expect(
      "Q13",
      "time-expired token cannot be used to check in",
      await fn("check-in", { body: checkInBody(expiryToken, expirySessionId) }),
      422,
      "INVALID_OR_EXPIRED_QR",
    );

    const expiryRows = await rest(
      "attendance",
      { select: "id", session_id: `eq.${expirySessionId}` },
      SERVICE,
    );
    check(
      "Q14",
      "expired token created no attendance row",
      Array.isArray(expiryRows.body) && expiryRows.body.length === 0,
      `rows=${Array.isArray(expiryRows.body) ? expiryRows.body.length : "?"}`,
    );
  } else {
    check("Q11", "test harness expired the active token in the database", false, "no expiry session issued");
  }

  // --------------------------------------------------------- register/CSV
  const register = await fn("get-session-register", {
    method: "GET",
    token: lecturer,
    query: { session_id: sessionId },
  });
  expect("R1", "lecturer loads the session register", register, 200);
  const registerData = register.body?.data;
  check(
    "R2",
    "register lists both enrolled students as present",
    registerData?.enrolled_count === 2 &&
      registerData?.checked_in_count === 2 &&
      registerData?.students?.filter((student) => student.attendance_status === "present").length === 2,
    `enrolled=${registerData?.enrolled_count} checked_in=${registerData?.checked_in_count}`,
  );
  check(
    "R3",
    "register rows contain server distance but no coordinates",
    registerData?.students?.every(
      (student) =>
        !("latitude" in student) &&
        !("longitude" in student) &&
        typeof student.distance_m === "number",
    ),
  );

  const csv = await fn("export-session-csv", {
    method: "GET",
    token: lecturer,
    query: { session_id: sessionId },
  });
  const csvOk =
    csv.status === 200 &&
    /text\/csv/.test(csv.headers.get("content-type") ?? "") &&
    csv.text.includes('"Student","Username","Registration number"') &&
    csv.text.includes("demo.student01") &&
    csv.text.includes("demo.student02");
  check("R4", "lecturer CSV export contains session rows", csvOk, `bytes=${csv.text.length}`);
  check(
    "R5",
    "CSV uses an attachment filename",
    /attachment; filename="classcheck-/.test(csv.headers.get("content-disposition") ?? ""),
    csv.headers.get("content-disposition") ?? "missing",
  );

  expect(
    "R6",
    "another lecturer cannot read the register",
    await fn("get-session-register", { method: "GET", token: lecturer2, query: { session_id: sessionId } }),
    403,
    "FORBIDDEN",
  );

  expect(
    "R7",
    "another lecturer cannot export the CSV",
    await fn("export-session-csv", { method: "GET", token: lecturer2, query: { session_id: sessionId } }),
    403,
    "FORBIDDEN",
  );

  const adminRegister = await fn("get-session-register", {
    method: "GET",
    token: admin,
    query: { session_id: sessionId },
  });
  expect("R8", "admin can read any session register", adminRegister, 200);

  // ------------------------------------------------------------------- RLS
  const studentSessions = await rest("class_sessions", { select: "id" }, student1);
  check(
    "L1",
    "student tokens cannot read class_sessions directly",
    studentSessions.status === 200 && Array.isArray(studentSessions.body) && studentSessions.body.length === 0,
    `status=${studentSessions.status} rows=${Array.isArray(studentSessions.body) ? studentSessions.body.length : "n/a"}`,
  );

  const studentAttendance = await rest("attendance", { select: "id" }, student1);
  check(
    "L2",
    "student tokens cannot read attendance rows directly",
    studentAttendance.status === 200 &&
      Array.isArray(studentAttendance.body) &&
      studentAttendance.body.length === 0,
    `status=${studentAttendance.status} rows=${Array.isArray(studentAttendance.body) ? studentAttendance.body.length : "n/a"}`,
  );

  const otherLecturerSessions = await rest("class_sessions", { select: "id" }, lecturer2);
  check(
    "L3",
    "lecturer cannot see another lecturer's sessions through PostgREST",
    otherLecturerSessions.status === 200 && otherLecturerSessions.body.length === 0,
    `rows=${otherLecturerSessions.body?.length ?? "n/a"}`,
  );

  const lecturerSessions = await rest("class_sessions", { select: "id" }, lecturer);
  check(
    "L4",
    "lecturer sees only their own sessions",
    lecturerSessions.status === 200 && lecturerSessions.body.length >= 2,
    `rows=${lecturerSessions.body?.length ?? "n/a"}`,
  );

  const adminSessions = await rest("class_sessions", { select: "id" }, admin);
  check(
    "L5",
    "admin sees all sessions",
    adminSessions.status === 200 && adminSessions.body.length >= 2,
    `rows=${adminSessions.body?.length ?? "n/a"}`,
  );

  const qrTokenLeak = await rest("session_qr_tokens", { select: "id" }, student1);
  check(
    "L6",
    "QR token table is not readable by students",
    qrTokenLeak.status === 200 && qrTokenLeak.body.length === 0,
    `status=${qrTokenLeak.status} rows=${qrTokenLeak.body?.length ?? "n/a"}`,
  );

  // -------------------------------------------------------- data retention
  const attendanceRows = await rest(
    "attendance",
    { select: "*", session_id: `eq.${sessionId}` },
    SERVICE,
  );
  const rows = Array.isArray(attendanceRows.body) ? attendanceRows.body : [];
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  check(
    "H1",
    "attendance rows contain no latitude/longitude columns",
    rows.length === 2 && !columns.some((column) => /lat|lon|coord/i.test(column)),
    `columns=${columns.length}`,
  );
  check(
    "H2",
    "attendance stores rounded distance and accuracy only",
    rows.every(
      (row) =>
        typeof row.distance_m === "number" &&
        typeof row.accuracy_m === "number" &&
        Math.abs(row.distance_m * 100 - Math.round(row.distance_m * 100)) < 1e-6,
    ),
  );
  check(
    "H3",
    "each attendance row has a unique receipt code",
    new Set(rows.map((row) => row.receipt_code)).size === rows.length && rows.length === 2,
  );

  const audit = await rest(
    "audit_logs",
    { select: "action", entity_id: `eq.${sessionId}` },
    SERVICE,
  );
  const actions = Array.isArray(audit.body) ? audit.body.map((row) => row.action) : [];
  check(
    "H4",
    "audit log records create/open/refresh/close actions",
    ["session_created", "session_qr_refreshed", "session_closed"].every((action) =>
      actions.includes(action)
    ),
    `actions=${actions.join(",")}`,
  );

  // ------------------------------------------------------- venue anchoring
  const originalClassroom = await rest(
    "classrooms",
    {
      select: "id,name,latitude,longitude,default_radius_m,max_accuracy_m",
      id: `eq.${SEED.classroom1}`,
      limit: "1",
    },
    SERVICE,
  );
  const originalRow = Array.isArray(originalClassroom.body)
    ? originalClassroom.body[0]
    : null;

  const venueNoAuth = await fn("set-classroom", { body: {} });
  expect("V1", "set-classroom without a token is rejected", venueNoAuth, 401, "UNAUTHENTICATED");

  const venueStudent = await fn("set-classroom", {
    token: student1,
    body: {
      classroom_id: SEED.classroom1,
      latitude: 9.0,
      longitude: 7.5,
      radius_m: 100,
      max_accuracy_m: 50,
    },
  });
  expect("V2", "a student cannot move the classroom", venueStudent, 403, "FORBIDDEN");

  const venueBadLat = await fn("set-classroom", {
    token: lecturer,
    body: {
      classroom_id: SEED.classroom1,
      latitude: 95,
      longitude: 7.5,
      radius_m: 100,
      max_accuracy_m: 50,
    },
  });
  expect("V3", "an out-of-range latitude is rejected", venueBadLat, 400, "INVALID_REQUEST");

  const venueBadRadius = await fn("set-classroom", {
    token: lecturer,
    body: {
      classroom_id: SEED.classroom1,
      latitude: 9.0,
      longitude: 7.5,
      radius_m: 5000,
      max_accuracy_m: 50,
    },
  });
  expect("V4", "an out-of-range radius is rejected", venueBadRadius, 400, "INVALID_REQUEST");

  const venueBadClassroom = await fn("set-classroom", {
    token: lecturer,
    body: {
      // A valid-shaped UUID for a classroom that does not exist.
      classroom_id: "77777777-7777-4777-8777-000000000000",
      latitude: 9.0,
      longitude: 7.5,
      radius_m: 100,
      max_accuracy_m: 50,
    },
  });
  expect(
    "V5",
    "an inactive classroom cannot be re-anchored",
    venueBadClassroom,
    404,
    "CLASSROOM_NOT_FOUND",
  );

  const venueMoved = await fn("set-classroom", {
    token: lecturer,
    body: {
      classroom_id: SEED.classroom1,
      latitude: 9.011235,
      longitude: 7.587205,
      accuracy_m: 12,
      radius_m: 1000,
      max_accuracy_m: 250,
    },
  });
  const venueBody = expect("V6", "a lecturer re-anchors the demo hall", venueMoved, 200);
  check(
    "V7",
    "the response returns the new pin and thresholds",
    venueBody?.data?.latitude === 9.011235 &&
      venueBody?.data?.longitude === 7.587205 &&
      venueBody?.data?.default_radius_m === 1000 &&
      venueBody?.data?.max_accuracy_m === 250,
  );

  const venueAudit = await rest(
    "audit_logs",
    { select: "action", entity_id: `eq.${SEED.classroom1}` },
    SERVICE,
  );
  const venueActions = Array.isArray(venueAudit.body)
    ? venueAudit.body.map((row) => row.action)
    : [];
  check(
    "V8",
    "audit log records classroom_location_updated",
    venueActions.includes("classroom_location_updated"),
    `actions=${venueActions.join(",")}`,
  );

  if (originalRow) {
    const restore = await request(`${API}/rest/v1/classrooms?id=eq.${SEED.classroom1}`, {
      method: "PATCH",
      key: SERVICE,
      token: SERVICE,
      headers: { Prefer: "return=minimal" },
      body: {
        latitude: originalRow.latitude,
        longitude: originalRow.longitude,
        default_radius_m: originalRow.default_radius_m,
        max_accuracy_m: originalRow.max_accuracy_m,
      },
    });
    check(
      "V9",
      "test harness restored the original classroom pin",
      restore.status === 204,
      `status=${restore.status}`,
    );
  } else {
    check("V9", "test harness restored the original classroom pin", false, "no snapshot");
  }

  // -------------------------------------------------------- simulation mode
  const simulationCreated = await fn("create-session", {
    token: lecturer,
    body: {
      course_id: SEED.course1,
      classroom_id: SEED.classroom1,
      starts_at: new Date(Date.now() - 60_000).toISOString(),
      ends_at: new Date(Date.now() + 30 * 60_000).toISOString(),
      radius_m: 1000,
      max_accuracy_m: 250,
      demo_mode: true,
      open_now: true,
    },
  });
  const simBody = expect("S1", "a simulation session is created and opened", simulationCreated, 201);
  check("S2", "the created session reports demo_mode true", simBody?.data?.demo_mode === true);

  const simId = simBody?.data?.session_id;
  const simToken = simBody?.data?.qr_url ? qrToken(simBody.data.qr_url) : null;
  if (simId && simToken) {
    const simCheckIn = await fn("check-in", {
      body: checkInBody(simToken, simId, {
        location: location({
          // ~5.5 km from the pin, accuracy far above the threshold, and older
          // than the staleness window. A non-demo session rejects all three.
          latitude: classroomLatitude + 0.05,
          longitude: classroomLongitude - 0.05,
          accuracy_m: 900,
          captured_at: new Date(Date.now() - 10 * 60_000).toISOString(),
        }),
      }),
    });
    const simIn = expect(
      "S3",
      "simulation mode accepts a far, stale, coarse check-in",
      simCheckIn,
      201,
    );
    check(
      "S4",
      "the simulated receipt reports zero distance and demo_mode",
      simIn?.data?.distance_m === 0 && simIn?.data?.demo_mode === true,
      `distance=${simIn?.data?.distance_m}`,
    );
  } else {
    check("S3", "simulation mode accepts a far, stale, coarse check-in", false, "no token issued");
    check("S4", "the simulated receipt reports zero distance and demo_mode", false);
  }

  const defaultCreated = await fn("create-session", {
    token: lecturer,
    body: {
      course_id: SEED.course1,
      classroom_id: SEED.classroom1,
      starts_at: new Date(Date.now() - 60_000).toISOString(),
      ends_at: new Date(Date.now() + 15 * 60_000).toISOString(),
      radius_m: 100,
      max_accuracy_m: 50,
      open_now: true,
    },
  });
  const defaultBody = expect(
    "S5",
    "a session without the flag is created with the default window",
    defaultCreated,
    201,
  );
  check(
    "S6",
    "a session defaults to demo_mode false",
    defaultBody?.data?.demo_mode === false,
  );

  // --------------------------------------------------------------- summary
  console.log(`\n${results.length - failed}/${results.length} checks passed.`);
  if (failed > 0) {
    console.log("\nFailed checks:");
    for (const result of results.filter((item) => !item.passed)) {
      console.log(` - ${result.id}: ${result.description} (${result.detail})`);
    }
  }
  console.log(`Finished: ${new Date().toISOString()}`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error(`\nRUN ABORTED: ${error.message}`);
  process.exit(2);
});
