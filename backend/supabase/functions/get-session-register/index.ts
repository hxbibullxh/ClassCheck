import {
  methodNotAllowed,
  ok,
  preflight,
  requestId,
  respondError,
} from "../_shared/http.ts";
import { requireSessionAccess, requireStaff } from "../_shared/supabase.ts";
import { loadSessionRegister } from "../_shared/register.ts";
import { requireUuid } from "../_shared/validation.ts";

Deno.serve(async (req) => {
  const id = requestId();
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "GET") return methodNotAllowed(id, "GET");

  try {
    const url = new URL(req.url);
    const sessionId = requireUuid(url.searchParams.get("session_id"), "session_id");

    const profile = await requireStaff(req);
    const session = await requireSessionAccess(sessionId, profile);
    const register = await loadSessionRegister(session, profile);

    return ok(register, id);
  } catch (error) {
    return respondError(error, id);
  }
});
