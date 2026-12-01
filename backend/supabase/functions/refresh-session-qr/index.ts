import {
  ApiError,
  methodNotAllowed,
  ok,
  preflight,
  readJson,
  requestId,
  respondError,
} from "../_shared/http.ts";
import { requireSessionAccess, requireStaff, writeAudit } from "../_shared/supabase.ts";
import { issueSessionToken } from "../_shared/qr.ts";
import { requireUuid } from "../_shared/validation.ts";

Deno.serve(async (req) => {
  const id = requestId();
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return methodNotAllowed(id, "POST");

  try {
    const profile = await requireStaff(req);
    const body = await readJson(req);
    const sessionId = requireUuid(body.session_id, "session_id");
    const session = await requireSessionAccess(sessionId, profile);

    const now = Date.now();
    if (session.status !== "open") {
      throw new ApiError(
        "SESSION_CLOSED",
        "Open the session before generating a QR code.",
        409,
      );
    }
    if (now < new Date(session.starts_at).getTime() || now > new Date(session.ends_at).getTime()) {
      throw new ApiError(
        "SESSION_CLOSED",
        "This session is outside its active time window.",
        409,
      );
    }

    const token = await issueSessionToken(session, profile.id);
    await writeAudit({
      actorId: profile.id,
      action: "session_qr_refreshed",
      entityType: "class_session",
      entityId: sessionId,
    });

    return ok(
      {
        session_id: sessionId,
        status: "open",
        qr_url: token.qrUrl,
        token_expires_at: token.expiresAt,
      },
      id,
    );
  } catch (error) {
    return respondError(error, id);
  }
});
