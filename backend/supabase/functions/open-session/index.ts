import {
  methodNotAllowed,
  ok,
  preflight,
  readJson,
  requestId,
  respondError,
} from "../_shared/http.ts";
import { requireSessionAccess, requireStaff, writeAudit } from "../_shared/supabase.ts";
import { openDraftSession } from "../_shared/qr.ts";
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
    const token = await openDraftSession(session, profile.id);

    await writeAudit({
      actorId: profile.id,
      action: "session_opened",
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
