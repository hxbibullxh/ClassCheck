import {
  methodNotAllowed,
  ok,
  preflight,
  readJson,
  requestId,
  respondError,
} from "../_shared/http.ts";
import {
  dbUpdate,
  requireSessionAccess,
  requireStaff,
  writeAudit,
} from "../_shared/supabase.ts";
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

    if (session.status !== "closed") {
      const closedAt = new Date().toISOString();

      await dbUpdate(
        "session_qr_tokens",
        { session_id: `eq.${sessionId}`, revoked_at: "is.null" },
        { revoked_at: closedAt },
        "id",
      );

      await dbUpdate(
        "class_sessions",
        { id: `eq.${sessionId}` },
        { status: "closed", closed_at: closedAt },
        "id",
      );

      await writeAudit({
        actorId: profile.id,
        action: "session_closed",
        entityType: "class_session",
        entityId: sessionId,
      });
    }

    return ok({ session_id: sessionId, status: "closed" }, id);
  } catch (error) {
    return respondError(error, id);
  }
});
