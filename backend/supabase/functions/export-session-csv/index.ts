import {
  ApiError,
  corsHeaders,
  methodNotAllowed,
  preflight,
  requestId,
  respondError,
} from "../_shared/http.ts";
import { requireSessionAccess, requireStaff } from "../_shared/supabase.ts";
import { loadSessionRegister } from "../_shared/register.ts";
import { requireUuid } from "../_shared/validation.ts";

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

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

    if (register.students.length === 0) {
      throw new ApiError("NO_REGISTER_DATA", "This session has no enrolled students to export.", 404);
    }

    const header = [
      "Student",
      "Username",
      "Registration number",
      "Status",
      "Checked in at (UTC)",
      "Distance (m)",
      "Accuracy (m)",
      "Receipt code",
    ];
    const lines = [header.map(csvCell).join(",")];
    for (const student of register.students) {
      lines.push([
        student.display_name,
        student.username,
        student.registration_number ?? "",
        student.attendance_status,
        student.checked_in_at ?? "",
        student.distance_m ?? "",
        student.accuracy_m ?? "",
        student.receipt_code ?? "",
      ].map(csvCell).join(","));
    }

    const csv = `\uFEFF${lines.join("\r\n")}\r\n`;
    const safeCode = register.course_code.replace(/[^A-Za-z0-9_-]/g, "-");
    const filename = `classcheck-${safeCode}-${sessionId}.csv`;

    return new Response(csv, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Request-Id": id,
      },
    });
  } catch (error) {
    return respondError(error, id);
  }
});
