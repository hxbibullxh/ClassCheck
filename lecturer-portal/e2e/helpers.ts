import { readFileSync } from "node:fs";
import { join } from "node:path";

const envFile = readFileSync(join(process.cwd(), ".env.local"), "utf8");

function env(key: string): string {
  const line = envFile
    .split(/\r?\n/)
    .find((entry) => entry.startsWith(`${key}=`));
  const value = line?.slice(key.length + 1).trim();
  if (!value) throw new Error(`Missing ${key} in .env.local`);
  return value;
}

const API = env("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/, "");
const ANON = env("NEXT_PUBLIC_SUPABASE_ANON_KEY");

export const SEED = {
  courseId: "66666666-6666-4666-8666-666666666666",
  classroomId: "88888888-8888-4888-8888-888888888888",
  lecturer: { email: "lecturer@classcheck.demo", password: "ClassCheck#2026" },
};

async function signIn(): Promise<string> {
  const response = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify(SEED.lecturer),
  });
  const payload = (await response.json()) as { access_token?: string };
  if (!response.ok || !payload.access_token) {
    throw new Error(`E2E sign-in failed: ${response.status}`);
  }
  return payload.access_token;
}

/** Creates a live session through the real Edge Function, for the student flow. */
/** Returns the public preview status for a QR link without consuming the token. */
export async function getPreviewStatus(sessionId: string, qrToken: string): Promise<number> {
  const response = await fetch(
    `${API}/functions/v1/get-session-preview?session_id=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(qrToken)}`,
    { headers: { apikey: ANON } },
  );
  return response.status;
}

export async function createOpenSession(): Promise<{ sessionId: string; token: string }> {
  const token = await signIn();
  const now = Date.now();
  const response = await fetch(`${API}/functions/v1/create-session`, {
    method: "POST",
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      course_id: SEED.courseId,
      classroom_id: SEED.classroomId,
      starts_at: new Date(now - 60_000).toISOString(),
      ends_at: new Date(now + 30 * 60_000).toISOString(),
      radius_m: 100,
      max_accuracy_m: 50,
      open_now: true,
    }),
  });

  const payload = (await response.json()) as {
    data?: { session_id: string; qr_url: string };
    error?: { message: string };
  };

  if (!response.ok || !payload.data?.qr_url) {
    throw new Error(`E2E session creation failed: ${response.status} ${payload.error?.message ?? ""}`);
  }

  const qr = new URL(payload.data.qr_url);
  const qrToken = qr.searchParams.get("token");
  if (!qrToken) throw new Error("E2E session creation returned no QR token.");

  return { sessionId: payload.data.session_id, token: qrToken };
}
