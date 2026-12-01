import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, "../../docs/screenshots");
mkdirSync(outDir, { recursive: true });

const envFile = readFileSync(resolve(here, "../.env.local"), "utf8");
function env(key) {
  const line = envFile.split(/\r?\n/).find((entry) => entry.startsWith(`${key}=`));
  const value = line?.slice(key.length + 1).trim();
  if (!value) throw new Error(`Missing ${key}`);
  return value;
}
const API = env("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/, "");
const ANON = env("NEXT_PUBLIC_SUPABASE_ANON_KEY");
const BASE = process.env.CLASSCHECK_CAPTURE_BASE_URL ?? "http://127.0.0.1:3000";

const COURSE = "66666666-6666-4666-8666-666666666666";
const CLASSROOM = "88888888-8888-4888-8888-888888888888";
const LECTURER = { email: "lecturer@classcheck.demo", password: "ClassCheck#2026" };

async function apiToken() {
  const response = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify(LECTURER),
  });
  const payload = await response.json();
  if (!response.ok || !payload.access_token) throw new Error(`Sign-in failed: ${response.status}`);
  return payload.access_token;
}

async function createSession(token) {
  const now = Date.now();
  const response = await fetch(`${API}/functions/v1/create-session`, {
    method: "POST",
    headers: { apikey: ANON, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      course_id: COURSE,
      classroom_id: CLASSROOM,
      starts_at: new Date(now - 60_000).toISOString(),
      ends_at: new Date(now + 30 * 60_000).toISOString(),
      radius_m: 100,
      max_accuracy_m: 50,
      open_now: true,
    }),
  });
  const payload = await response.json();
  if (!response.ok || !payload.data?.qr_url) {
    throw new Error(`Create session failed: ${response.status} ${payload.error?.message ?? ""}`);
  }
  const token2 = new URL(payload.data.qr_url).searchParams.get("token");
  return { id: payload.data.session_id, token: token2 };
}

async function closeSession(authToken, sessionId) {
  await fetch(`${API}/functions/v1/close-session`, {
    method: "POST",
    headers: { apikey: ANON, Authorization: `Bearer ${authToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId }),
  });
}

async function shot(page, name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(outDir, name), fullPage: true });
  console.log("saved", join(outDir, name));
}

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1440, height: 960 },
  deviceScaleFactor: 1,
  geolocation: { latitude: 6.0, longitude: 3.0, accuracy: 10 },
  permissions: ["geolocation"],
});
const page = await context.newPage();

await page.goto(`${BASE}/sign-in`);
await page.waitForLoadState("networkidle");
await shot(page, "01-sign-in.png");

await page.getByLabel("University email").fill(LECTURER.email);
await page.getByLabel("Password").fill(LECTURER.password);
await page.getByRole("button", { name: "Sign in to the portal" }).click();
await page.waitForURL(/\/dashboard/);
await page.getByRole("heading", { name: /Good to see you/ }).waitFor();
await shot(page, "02-lecturer-dashboard.png");

await page.getByRole("link", { name: "Start a session", exact: true }).click();
await page.getByRole("heading", { name: "Set up today's attendance" }).waitFor();
await shot(page, "03-create-session.png");

await page.getByRole("button", { name: "Create and open now" }).click();
await page.waitForURL(/\/sessions\/[0-9a-f-]{36}/);
await page.getByRole("img", { name: /QR code to check in/ }).waitFor();
await shot(page, "04-live-session-qr.png");

const firstSessionId = page.url().match(/sessions\/([0-9a-f-]{36})/)?.[1];

const authToken = await apiToken();
const studentSession = await createSession(authToken);
const checkInUrl = `${BASE}/check-in?session=${studentSession.id}&token=${studentSession.token}`;

await page.goto(checkInUrl);
await page.getByRole("heading", { name: "Confirm your identity" }).waitFor();
await shot(page, "05-check-in-identity.png");

// Mobile-sized capture of the same flow, stopped before submission.
const mobileContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  geolocation: { latitude: 6.0, longitude: 3.0, accuracy: 12 },
  permissions: ["geolocation"],
});
const mobile = await mobileContext.newPage();
await mobile.goto(checkInUrl);
await mobile.getByLabel("Username").fill("demo.student01");
await mobile.getByLabel("Registration number").fill("MIU/SE/DEMO001");
await mobile.getByRole("button", { name: "Continue" }).click();
await mobile.getByRole("heading", { name: "Verify your location" }).waitFor();
await shot(mobile, "06-mobile-verify-location.png");
await mobileContext.close();

await page.getByLabel("Username").fill("demo.student01");
await page.getByLabel("Registration number").fill("MIU/SE/DEMO001");
await page.getByRole("button", { name: "Continue" }).click();
await page.getByRole("heading", { name: "Verify your location" }).waitFor();
await shot(page, "07-check-in-verify.png");

await page.getByRole("button", { name: "Verify location and mark attendance" }).click();
await page.getByRole("heading", { name: "Attendance recorded" }).waitFor();
await shot(page, "08-check-in-success.png");

await closeSession(authToken, studentSession.id);
if (firstSessionId) await closeSession(authToken, firstSessionId);

await browser.close();
console.log("done");
