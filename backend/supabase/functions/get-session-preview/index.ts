import {
  ApiError,
  methodNotAllowed,
  ok,
  preflight,
  requestId,
  respondError,
} from "../_shared/http.ts";
import { dbSelectOne } from "../_shared/supabase.ts";
import { enforceRateLimit } from "../_shared/qr.ts";
import {
  requireTokenShape,
  requireUuid,
  sha256Hex,
} from "../_shared/validation.ts";

Deno.serve(async (req) => {
  const id = requestId();
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "GET") return methodNotAllowed(id, "GET");

  try {
    const url = new URL(req.url);
    const sessionId = requireUuid(url.searchParams.get("session_id"), "session_id");
    const rawToken = requireTokenShape(url.searchParams.get("token"));

    const rateKey = await sha256Hex(`preview|${sessionId}|${rawToken}`);
    await enforceRateLimit(rateKey, 60, 60);

    const tokenHash = await sha256Hex(rawToken);
    const now = Date.now();

    const tokenRow = await dbSelectOne<{
      session_id: string;
      expires_at: string;
      revoked_at: string | null;
    }>("session_qr_tokens", {
      select: "session_id,expires_at,revoked_at",
      token_hash: `eq.${tokenHash}`,
    });

    if (
      !tokenRow ||
      tokenRow.session_id !== sessionId ||
      tokenRow.revoked_at !== null ||
      new Date(tokenRow.expires_at).getTime() <= now
    ) {
      throw new ApiError(
        "INVALID_OR_EXPIRED_QR",
        "This QR code is invalid or has expired. Scan the code your lecturer is displaying now.",
        422,
      );
    }

    const session = await dbSelectOne<{
      id: string;
      status: string;
      starts_at: string;
      ends_at: string;
      courses: { course_code: string; title: string; lecturer_id: string };
    }>("class_sessions", {
      select: "id,status,starts_at,ends_at,courses!inner(course_code,title,lecturer_id)",
      id: `eq.${sessionId}`,
    });

    if (!session) {
      throw new ApiError("SESSION_NOT_FOUND", "That class session was not found.", 404);
    }

    if (
      session.status !== "open" ||
      now < new Date(session.starts_at).getTime() ||
      now > new Date(session.ends_at).getTime()
    ) {
      throw new ApiError(
        "SESSION_CLOSED",
        "This attendance session is closed or outside its active time window.",
        409,
      );
    }

    const lecturer = await dbSelectOne<{ display_name: string }>("profiles", {
      select: "display_name",
      id: `eq.${session.courses.lecturer_id}`,
    });

    return ok(
      {
        session_id: sessionId,
        course_code: session.courses.course_code,
        course_title: session.courses.title,
        lecturer_display_name: lecturer?.display_name ?? "Lecturer",
        status: session.status,
        session_ends_at: session.ends_at,
        token_expires_at: tokenRow.expires_at,
      },
      id,
    );
  } catch (error) {
    return respondError(error, id);
  }
});
