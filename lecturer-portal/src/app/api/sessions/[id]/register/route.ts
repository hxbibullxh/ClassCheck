import { NextResponse } from "next/server";
import { fetchFunction } from "@/lib/api";
import { apiFailure, badSessionId, requireStaffApi, SESSION_ID_PATTERN } from "@/lib/api-auth";
import type { SessionRegister } from "@/lib/types";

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
    const register = await fetchFunction<SessionRegister>("get-session-register", {
      token: context.token,
      method: "GET",
      query: { session_id: id },
    });

    return NextResponse.json(
      { data: register },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (cause) {
    return apiFailure(cause);
  }
}
