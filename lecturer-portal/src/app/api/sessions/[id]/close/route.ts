import { NextResponse } from "next/server";
import { fetchFunction } from "@/lib/api";
import { apiFailure, badSessionId, requireStaffApi, SESSION_ID_PATTERN } from "@/lib/api-auth";
import { clearQrCookie } from "@/lib/qr-cookie";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!SESSION_ID_PATTERN.test(id)) return badSessionId();

  const { context, error } = await requireStaffApi();
  if (error) return error;

  try {
    const closed = await fetchFunction<{ session_id: string; status: "closed" }>(
      "close-session",
      {
        token: context.token,
        method: "POST",
        body: { session_id: id },
      },
    );

    await clearQrCookie(id);

    return NextResponse.json(
      { status: closed.status },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (cause) {
    return apiFailure(cause);
  }
}
