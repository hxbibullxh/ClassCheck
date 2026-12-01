import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { fetchFunction } from "@/lib/api";
import { apiFailure, badSessionId, requireStaffApi, SESSION_ID_PATTERN } from "@/lib/api-auth";
import { saveQrCookie } from "@/lib/qr-cookie";
import type { QrIssue } from "@/lib/types";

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
    const issued = await fetchFunction<QrIssue>("refresh-session-qr", {
      token: context.token,
      method: "POST",
      body: { session_id: id },
    });

    const qrDataUrl = await QRCode.toDataURL(issued.qr_url, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 640,
      color: { dark: "#0A1226", light: "#FFFFFF" },
    });

    await saveQrCookie(id, issued.qr_url, issued.token_expires_at);

    return NextResponse.json(
      {
        status: issued.status,
        qrDataUrl,
        expiresAt: issued.token_expires_at,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (cause) {
    return apiFailure(cause);
  }
}
