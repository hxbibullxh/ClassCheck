import { ApiError } from "./http.ts";
import { generateOpaqueToken, sha256Hex } from "./validation.ts";
import { dbRpc, dbUpdate, type SessionRow } from "./supabase.ts";

export type IssuedToken = {
  token: string;
  expiresAt: string;
  qrUrl: string;
  ttlSeconds: number;
};

export function qrTtlSeconds(): number {
  const raw = Number(Deno.env.get("QR_TOKEN_TTL_SECONDS") ?? "300");
  if (!Number.isFinite(raw)) return 300;
  return Math.min(900, Math.max(60, Math.floor(raw)));
}

export function buildQrUrl(sessionId: string, token: string): string {
  const base = Deno.env.get("CLASSCHECK_QR_BASE_URL") ??
    "http://10.154.172.205:3000/check-in";
  const url = new URL(base);
  url.searchParams.set("session", sessionId);
  url.searchParams.set("token", token);
  return url.toString();
}

export async function issueSessionToken(
  session: Pick<SessionRow, "id" | "ends_at">,
  createdBy: string,
): Promise<IssuedToken> {
  const now = Date.now();
  const endsAt = new Date(session.ends_at).getTime();
  const ttlSeconds = Math.min(qrTtlSeconds(), Math.floor((endsAt - now) / 1000));

  if (!Number.isFinite(endsAt) || ttlSeconds < 10) {
    throw new ApiError(
      "SESSION_CLOSED",
      "This session has ended. Ask your lecturer to open a new session.",
      409,
    );
  }

  const token = generateOpaqueToken();
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(now + ttlSeconds * 1000).toISOString();

  try {
    await dbRpc("issue_session_qr_token", {
      p_session_id: session.id,
      p_token_hash: tokenHash,
      p_expires_at: expiresAt,
      p_created_by: createdBy,
    });
  } catch {
    throw new ApiError("INTERNAL_ERROR", "The QR code could not be issued.", 500, true);
  }

  return {
    token,
    expiresAt,
    qrUrl: buildQrUrl(session.id, token),
    ttlSeconds,
  };
}

export async function openDraftSession(
  session: SessionRow,
  actorId: string,
): Promise<IssuedToken> {
  if (session.status === "open") {
    throw new ApiError(
      "SESSION_ALREADY_OPEN",
      "This session is already open. Refresh the QR code instead.",
      409,
    );
  }
  if (session.status === "closed") {
    throw new ApiError(
      "SESSION_CLOSED",
      "This session has been closed and cannot be reopened.",
      409,
    );
  }

  const now = Date.now();
  if (now < new Date(session.starts_at).getTime() - 5 * 60 * 1000) {
    throw new ApiError(
      "INVALID_SESSION_WINDOW",
      "This session cannot be opened more than five minutes before its start time.",
      400,
    );
  }
  if (now >= new Date(session.ends_at).getTime()) {
    throw new ApiError(
      "SESSION_CLOSED",
      "This session has ended. Create a new session with a future end time.",
      409,
    );
  }

  const updated = await dbUpdate<{ id: string }>(
    "class_sessions",
    { id: `eq.${session.id}`, status: "eq.draft" },
    { status: "open", opened_at: new Date(now).toISOString() },
    "id",
  );

  if (updated.length === 0) {
    throw new ApiError(
      "SESSION_ALREADY_OPEN",
      "This session state changed. Reload the page and try again.",
      409,
      true,
    );
  }

  try {
    return await issueSessionToken(session, actorId);
  } catch (error) {
    await dbUpdate(
      "class_sessions",
      { id: `eq.${session.id}`, status: "eq.open" },
      { status: "draft", opened_at: null },
      "id",
    );
    throw error;
  }
}

export async function enforceRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<void> {
  let data: unknown;
  try {
    data = await dbRpc("consume_rate_limit", {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
  } catch {
    throw new ApiError("INTERNAL_ERROR", "The request could not be processed.", 500, true);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== "object" || (row as { allowed?: boolean }).allowed !== true) {
    throw new ApiError(
      "RATE_LIMITED",
      "Too many attempts. Wait a moment before trying again.",
      429,
      true,
    );
  }
}
