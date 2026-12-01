import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Brand } from "@/components/ui";
import { CheckInFlow } from "@/components/check-in-flow";
import { parseCheckInParams } from "@/lib/checkin";
import { ApiClientError, fetchFunction } from "@/lib/api";
import type { SessionPreview } from "@/lib/types";

export const metadata: Metadata = {
  title: "Check in",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-paper px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-lg">
        <Link href="/" aria-label="ClassCheck home" className="inline-block">
          <Brand />
        </Link>
        <div className="mt-6">{children}</div>
        <p className="mt-8 text-center text-[11px] leading-5 text-slate-400">
          ClassCheck checks your location once, only when you submit attendance. It never
          tracks you in the background.
        </p>
        <p className="mt-2 text-center text-[11px] leading-5 text-slate-400">
          <Link
            href="/locate"
            className="font-medium text-slate-500 underline underline-offset-2 hover:text-ink-900"
          >
            Location problem? Check this device
          </Link>
        </p>
      </div>
    </main>
  );
}

function Problem({
  title,
  body,
  detail,
}: {
  title: string;
  body: string;
  detail?: string;
}) {
  return (
    <Shell>
      <section className="card p-6 text-center sm:p-8" role="alert">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-danger-50 text-danger-700">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-ink-950">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{body}</p>
        {detail && (
          <p className="mt-3 rounded-lg bg-mist px-3 py-2 font-mono text-[11px] text-slate-500">
            {detail}
          </p>
        )}
        <p className="mt-6 text-[13px] leading-6 text-slate-500">
          Ask your lecturer for the current QR code, then scan it again.
        </p>
      </section>
    </Shell>
  );
}

export default async function CheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string; token?: string }>;
}) {
  const params = await searchParams;
  const link = parseCheckInParams(params.session, params.token);

  if (!link) {
    return (
      <Problem
        title="This check-in link is not valid"
        body="The address is missing a recognised session or QR code. Scan the QR code your lecturer is displaying."
      />
    );
  }

  let preview: SessionPreview;
  try {
    preview = await fetchFunction<SessionPreview>("get-session-preview", {
      method: "GET",
      query: { session_id: link.sessionId, token: link.token },
    });
  } catch (error) {
    if (error instanceof ApiClientError) {
      const copy =
        error.code === "INVALID_OR_EXPIRED_QR"
          ? {
              title: "This QR code has expired",
              body: "Ask your lecturer to display the current code, then scan it again.",
            }
          : error.code === "SESSION_CLOSED"
            ? {
                title: "This session is closed",
                body: "The attendance window has ended or your lecturer closed it. Ask them if attendance is still being taken.",
              }
            : {
                title: "Check-in is unavailable",
                body: error.message,
              };
      return <Problem title={copy.title} body={copy.body} detail={error.requestId ?? undefined} />;
    }
    return (
      <Problem
        title="Check-in is unavailable"
        body="We could not reach ClassCheck. Check your connection and scan the code again."
      />
    );
  }

  return (
    <Shell>
      <CheckInFlow sessionId={link.sessionId} token={link.token} preview={preview} />
    </Shell>
  );
}
