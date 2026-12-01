import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft, Clock3, MapPin } from "lucide-react";
import { Card } from "@/components/ui";
import { LiveSessionPanel } from "@/components/live-session-panel";
import { ApiClientError, fetchFunction } from "@/lib/api";
import { readQrCookie } from "@/lib/qr-cookie";
import { requireStaffPage, staffAccessToken } from "@/lib/supabase/server";
import { formatDateTime, formatTime } from "@/lib/format";
import type { SessionRegister } from "@/lib/types";

export const metadata: Metadata = { title: "Live session" };
export const dynamic = "force-dynamic";

type SessionRow = {
  id: string;
  status: "draft" | "open" | "closed";
  starts_at: string;
  ends_at: string;
  radius_m: number;
  max_accuracy_m: number;
  classrooms: { name: string } | { name: string }[];
  courses: { course_code: string; title: string } | { course_code: string; title: string }[];
};

function single<T>(value: T | T[]): T {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase } = await requireStaffPage();

  const { data } = await supabase
    .from("class_sessions")
    .select(
      "id,status,starts_at,ends_at,radius_m,max_accuracy_m,classrooms!inner(name),courses!inner(course_code,title)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  const session = data as SessionRow;
  const course = single(session.courses);
  const classroom = single(session.classrooms);

  const { data: authData } = await supabase.auth.getSession();
  const token = await staffAccessToken(supabase);

  let register: SessionRegister | null = null;
  let registerError: string | null = null;
  if (token) {
    try {
      register = await fetchFunction<SessionRegister>("get-session-register", {
        token,
        method: "GET",
        query: { session_id: id },
      });
    } catch (error) {
      registerError =
        error instanceof ApiClientError
          ? error.message
          : "The live register could not be loaded. Refresh the page to try again.";
    }
  } else if (!authData.session) {
    registerError = "Your sign-in could not be verified. Sign in again.";
  }

  const storedQr = session.status === "open" ? await readQrCookie(id) : null;
  let initialQr: { dataUrl: string; expiresAt: string } | null = null;
  if (storedQr) {
    try {
      initialQr = {
        dataUrl: await QRCode.toDataURL(storedQr.url, {
          errorCorrectionLevel: "M",
          margin: 2,
          width: 640,
          color: { dark: "#0A1226", light: "#FFFFFF" },
        }),
        expiresAt: storedQr.expiresAt,
      };
    } catch {
      initialQr = null;
    }
  }

  return (
    <div className="animate-fade-up">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 transition hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to dashboard
      </Link>

      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">{course.course_code}</p>
          <h1 className="mt-1.5 text-[28px] font-semibold leading-tight tracking-[-0.03em] text-ink-950 sm:text-[32px]">
            {course.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDateTime(session.starts_at)} – {formatTime(session.ends_at)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {classroom.name}
            </span>
          </div>
        </div>
        <p className="shrink-0 font-mono text-[11px] text-slate-400">Session {session.id.slice(0, 8)}</p>
      </div>

      {registerError && !register && (
        <Card className="mt-6 border-warning-600/20 bg-warning-50 px-4 py-3 text-[13px] leading-6 text-warning-700">
          The live register is temporarily unavailable: {registerError}
        </Card>
      )}

      <div className="mt-6">
        <LiveSessionPanel
          session={{
            id: session.id,
            status: session.status,
            starts_at: session.starts_at,
            ends_at: session.ends_at,
            radius_m: session.radius_m,
            max_accuracy_m: session.max_accuracy_m,
            course_code: course.course_code,
            course_title: course.title,
            classroom_name: classroom.name,
          }}
          initialQr={initialQr}
          initialRegister={register}
          initialRegisterError={registerError}
        />
      </div>
    </div>
  );
}
