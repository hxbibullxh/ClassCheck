import { apiFailure, badSessionId, requireStaffApi, SESSION_ID_PATTERN } from "@/lib/api-auth";
import { fetchCsv } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!SESSION_ID_PATTERN.test(id)) return badSessionId();

  const { context, error } = await requireStaffApi();
  if (error) return error;

  try {
    const { blob, filename } = await fetchCsv(
      "export-session-csv",
      { session_id: id },
      context.token,
    );

    return new Response(blob, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (cause) {
    return apiFailure(cause);
  }
}
