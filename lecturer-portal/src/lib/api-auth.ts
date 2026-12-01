import { NextResponse } from "next/server";
import { ApiClientError } from "@/lib/api";
import { getStaffProfile, staffAccessToken } from "@/lib/supabase/server";

export const SESSION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type StaffApiContext = {
  token: string;
  userId: string;
  role: "lecturer" | "admin";
  displayName: string;
};

export async function requireStaffApi(): Promise<
  { context: StaffApiContext; error?: never } | { context?: never; error: NextResponse }
> {
  const staff = await getStaffProfile();
  if (!staff) {
    return {
      error: NextResponse.json(
        {
          error: {
            code: "UNAUTHENTICATED",
            message: "Your session has expired. Sign in again to continue.",
          },
        },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  const token = await staffAccessToken(staff.supabase);
  if (!token) {
    return {
      error: NextResponse.json(
        {
          error: {
            code: "UNAUTHENTICATED",
            message: "Your session has expired. Sign in again to continue.",
          },
        },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  return {
    context: {
      token,
      userId: staff.userId,
      role: staff.profile.role === "admin" ? "admin" : "lecturer",
      displayName: staff.profile.display_name,
    },
  };
}

export function badSessionId(): NextResponse {
  return NextResponse.json(
    {
      error: {
        code: "INVALID_REQUEST",
        message: "This session link is not valid.",
      },
    },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}

export function apiFailure(error: unknown): NextResponse {
  if (error instanceof ApiClientError) {
    const status = error.status >= 400 && error.status < 600 ? error.status : 502;
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          retryable: error.retryable,
          request_id: error.requestId,
        },
      },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "The server could not complete this request. Please try again.",
        retryable: true,
      },
    },
    { status: 502, headers: { "Cache-Control": "no-store" } },
  );
}
