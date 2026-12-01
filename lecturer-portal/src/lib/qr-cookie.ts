import { cookies } from "next/headers";

export type StoredQr = {
  url: string;
  expiresAt: string;
};

export function qrCookieName(sessionId: string): string {
  return `cc_qr_${sessionId.replace(/-/g, "")}`;
}

export async function saveQrCookie(
  sessionId: string,
  qrUrl: string,
  expiresAt: string,
): Promise<void> {
  const store = await cookies();
  const ttlSeconds = Math.max(
    1,
    Math.min(900, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)),
  );
  store.set(qrCookieName(sessionId), JSON.stringify({ url: qrUrl, expiresAt }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ttlSeconds,
  });
}

export async function readQrCookie(sessionId: string): Promise<StoredQr | null> {
  const store = await cookies();
  const raw = store.get(qrCookieName(sessionId))?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredQr;
    if (typeof parsed.url !== "string" || typeof parsed.expiresAt !== "string") return null;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearQrCookie(sessionId: string): Promise<void> {
  const store = await cookies();
  store.delete(qrCookieName(sessionId));
}
