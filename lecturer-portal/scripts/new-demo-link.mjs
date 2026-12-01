/**
 * Local demo helper: opens a fresh session and prints a direct student link.
 *
 * Use this when testing the lecturer portal and student web check-in on the
 * same computer, where scanning the displayed QR would point a phone at
 * localhost. The QR token is valid for 5 minutes; run this again for a new one.
 *
 *   node scripts/new-demo-link.mjs
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const envFile = readFileSync(resolve(here, "../.env.local"), "utf8");
const readEnv = (key) => {
  const line = envFile.split(/\r?\n/).find((entry) => entry.startsWith(`${key}=`));
  const value = line?.slice(key.length + 1).trim();
  if (!value) throw new Error(`Missing ${key} in .env.local`);
  return value;
};

const API = readEnv("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/, "");
const ANON = readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
const PORTAL = process.env.CLASSCHECK_PORTAL_URL ?? "http://localhost:3000";
const RADIUS_M = Number(process.env.CLASSCHECK_RADIUS_M ?? "100");
const MAX_ACCURACY_M = Number(process.env.CLASSCHECK_MAX_ACCURACY_M ?? "50");

const auth = await fetch(`${API}/auth/v1/token?grant_type=password`, {
  method: "POST",
  headers: { apikey: ANON, "Content-Type": "application/json" },
  body: JSON.stringify({ email: "lecturer@classcheck.demo", password: "ClassCheck#2026" }),
}).then((response) => response.json());

if (!auth.access_token) throw new Error("Could not sign in as the demo lecturer.");

const now = Date.now();
const created = await fetch(`${API}/functions/v1/create-session`, {
  method: "POST",
  headers: { apikey: ANON, Authorization: `Bearer ${auth.access_token}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    course_id: "66666666-6666-4666-8666-666666666666",
    classroom_id: "88888888-8888-4888-8888-888888888888",
    starts_at: new Date(now - 60_000).toISOString(),
    ends_at: new Date(now + 45 * 60_000).toISOString(),
    radius_m: RADIUS_M,
    max_accuracy_m: MAX_ACCURACY_M,
    open_now: true,
  }),
}).then((response) => response.json());

if (!created.data?.qr_url) {
  throw new Error(`Could not create a session: ${JSON.stringify(created.error ?? created)}`);
}

console.log("");
console.log("ClassCheck demo session is open.");
console.log("");
console.log(`  Lecturer register : ${PORTAL}/sessions/${created.data.session_id}`);
console.log(`  Student check-in  : ${created.data.qr_url}`);
console.log("");
console.log("  Student identity  : demo.student01 / MIU/SE/DEMO001");
console.log("  QR token lifetime : 5 minutes from now (run this script again for a new one)");
console.log("");
console.log("  Do not press 'Refresh code' on the lecturer page while using this link;");
console.log("  refreshing revokes the token in the printed link.");
console.log("");
