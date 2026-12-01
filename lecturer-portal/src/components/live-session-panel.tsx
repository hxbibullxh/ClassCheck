"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  Download,
  QrCode,
  RefreshCw,
  Search,
  Square,
  TriangleAlert,
  Users,
} from "lucide-react";
import { Alert, Button, EmptyState, StatusPill } from "@/components/ui";
import { formatCountdown, formatDateTime, formatTime } from "@/lib/format";
import type { SessionRegister } from "@/lib/types";

type SessionView = {
  id: string;
  status: "draft" | "open" | "closed";
  starts_at: string;
  ends_at: string;
  radius_m: number;
  max_accuracy_m: number;
  course_code: string;
  course_title: string;
  classroom_name: string;
};

type QrState = { dataUrl: string; expiresAt: string };
type ApiError = { code?: string; message?: string };
type ApiResult = {
  status?: string;
  qrDataUrl?: string;
  expiresAt?: string;
  error?: ApiError;
};

async function readApiResult(response: Response): Promise<ApiResult> {
  try {
    return (await response.json()) as ApiResult;
  } catch {
    return { error: { message: "The server returned an unreadable response." } };
  }
}

export function LiveSessionPanel({
  session,
  initialQr,
  initialRegister,
  initialRegisterError,
}: {
  session: SessionView;
  initialQr: QrState | null;
  initialRegister: SessionRegister | null;
  initialRegisterError: string | null;
}) {
  const [status, setStatus] = useState(session.status);
  const [qr, setQr] = useState<QrState | null>(initialQr);
  const [register, setRegister] = useState<SessionRegister | null>(initialRegister);
  const [registerError, setRegisterError] = useState<string | null>(initialRegisterError);
  const [busy, setBusy] = useState<"open" | "refresh" | "close" | "register" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refreshRegister = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) setBusy("register");
      try {
        const response = await fetch(`/api/sessions/${session.id}/register`, {
          cache: "no-store",
        });
        const result = (await response.json()) as {
          data?: SessionRegister;
          error?: ApiError;
        };
        if (!response.ok || result.error || !result.data) {
          setRegisterError(
            result.error?.message ?? "The register could not be refreshed.",
          );
        } else {
          setRegister(result.data);
          setRegisterError(null);
        }
      } catch {
        setRegisterError("The register could not be refreshed. Check your connection.");
      } finally {
        if (showSpinner) setBusy(null);
      }
    },
    [session.id],
  );

  useEffect(() => {
    pollRef.current = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        void refreshRegister(false);
      }
    }, 15000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [refreshRegister]);

  useEffect(() => {
    if (!qr) {
      setRemaining(null);
      return;
    }
    function tick() {
      const seconds = Math.floor((new Date(qr!.expiresAt).getTime() - Date.now()) / 1000);
      setRemaining(seconds);
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [qr]);

  const qrExpired = qr !== null && remaining !== null && remaining <= 0;

  async function openSession() {
    setBusy("open");
    setActionError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/sessions/${session.id}/open`, { method: "POST" });
      const result = await readApiResult(response);
      if (!response.ok || !result.qrDataUrl || !result.expiresAt) {
        setActionError(result.error?.message ?? "The session could not be opened.");
        return;
      }
      setStatus("open");
      setQr({ dataUrl: result.qrDataUrl, expiresAt: result.expiresAt });
      setNotice("Session opened. Students can scan the code now.");
    } catch {
      setActionError("The session could not be opened. Check your connection.");
    } finally {
      setBusy(null);
    }
  }

  async function refreshQr() {
    if (
      qr &&
      !window.confirm(
        "Generate a new QR code? The code currently on screen will stop working immediately.",
      )
    ) {
      return;
    }
    setBusy("refresh");
    setActionError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/sessions/${session.id}/refresh`, { method: "POST" });
      const result = await readApiResult(response);
      if (!response.ok || !result.qrDataUrl || !result.expiresAt) {
        setActionError(result.error?.message ?? "A new QR code could not be generated.");
        return;
      }
      setQr({ dataUrl: result.qrDataUrl, expiresAt: result.expiresAt });
      setNotice("New QR code issued. The previous code is no longer valid.");
    } catch {
      setActionError("A new QR code could not be generated. Check your connection.");
    } finally {
      setBusy(null);
    }
  }

  async function closeSession() {
    if (
      !window.confirm(
        "Close this session? Students will no longer be able to check in and the QR code will be revoked.",
      )
    ) {
      return;
    }
    setBusy("close");
    setActionError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/sessions/${session.id}/close`, { method: "POST" });
      const result = await readApiResult(response);
      if (!response.ok) {
        setActionError(result.error?.message ?? "The session could not be closed.");
        return;
      }
      setStatus("closed");
      setQr(null);
      setNotice("Session closed. The active QR code has been revoked.");
      void refreshRegister(false);
    } catch {
      setActionError("The session could not be closed. Check your connection.");
    } finally {
      setBusy(null);
    }
  }

  const students = useMemo(() => register?.students ?? [], [register]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return students;
    return students.filter((student) =>
      [student.display_name, student.username, student.registration_number ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [students, query]);

  const checkedIn = register?.checked_in_count ?? 0;
  const enrolled = register?.enrolled_count ?? 0;

  return (
    <div className="space-y-6">
      {actionError && (
        <Alert tone="error" title="Action not completed">
          {actionError}
        </Alert>
      )}
      {notice && (
        <Alert tone="success" title={notice}>
          The register updates automatically every 15 seconds.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <section className="card overflow-hidden" aria-labelledby="qr-heading">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow">Attendance code</p>
              <h2 id="qr-heading" className="mt-0.5 text-[15px] font-semibold text-ink-950">
                {status === "open" ? "Display to students" : "Not active"}
              </h2>
            </div>
            <StatusPill status={status} />
          </div>

          <div className="px-5 py-5">
            {status === "closed" ? (
              <div className="rounded-xl border border-dashed border-line bg-mist/50 px-4 py-8 text-center">
                <Square className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-ink-900">Session closed</p>
                <p className="mt-1 text-[12px] leading-5 text-slate-500">
                  The active QR code was revoked. Create a new session if class continues.
                </p>
              </div>
            ) : !qr ? (
              <div className="rounded-xl border border-dashed border-line bg-mist/50 px-4 py-8 text-center">
                <QrCode className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-ink-900">
                  {status === "draft" ? "Session is a draft" : "No active code on this screen"}
                </p>
                <p className="mt-1 text-[12px] leading-5 text-slate-500">
                  {status === "draft"
                    ? "Open the session when class starts. A five-minute code is created automatically."
                    : "Generate a fresh code to let students check in."}
                </p>
                <Button
                  type="button"
                  className="mt-4 w-full"
                  loading={busy === "open" || busy === "refresh"}
                  onClick={status === "draft" ? openSession : refreshQr}
                  icon={<QrCode className="h-4 w-4" aria-hidden="true" />}
                >
                  {status === "draft" ? "Open session and show QR" : "Generate QR code"}
                </Button>
              </div>
            ) : (
              <div className="text-center">
                <div className="mx-auto w-full max-w-[280px] rounded-xl border border-line bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qr.dataUrl}
                    alt={`QR code to check in to ${session.course_code}`}
                    width={280}
                    height={280}
                    className="block h-auto w-full"
                  />
                </div>

                <div className="mt-4">
                  <p className="text-[12px] font-medium text-slate-500">Code expires in</p>
                  <p
                    className={`mt-0.5 text-[28px] font-semibold tabular-nums tracking-[-0.03em] ${
                      qrExpired ? "text-danger-700" : "text-ink-950"
                    }`}
                    aria-live="polite"
                  >
                    {qrExpired ? "Expired" : formatCountdown(remaining ?? 0)}
                  </p>
                  {qrExpired ? (
                    <p className="mt-1 text-[12px] leading-5 text-danger-700">
                      Students can no longer use this code. Generate a new one.
                    </p>
                  ) : (
                    <p className="mt-1 text-[12px] leading-5 text-slate-500">
                      The session stays open until {formatTime(session.ends_at)}.
                    </p>
                  )}
                </div>

                <div className="mt-4 grid gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    loading={busy === "refresh"}
                    disabled={status !== "open"}
                    onClick={refreshQr}
                    icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                  >
                    Refresh code
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    loading={busy === "close"}
                    onClick={closeSession}
                    icon={<Square className="h-4 w-4" aria-hidden="true" />}
                  >
                    Close session
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-line bg-mist/40 px-5 py-3 text-[11px] leading-5 text-slate-500">
            The QR token is stored only as a SHA-256 hash. Refreshing revokes the previous
            code immediately.
          </div>
        </section>

        <section className="space-y-4" aria-labelledby="register-heading">
          <div className="grid grid-cols-2 gap-3">
            <div className="card px-4 py-4">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-medium text-slate-500">Checked in</p>
                <CheckCircle2 className="h-4 w-4 text-success-600" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-[28px] font-semibold tabular-nums tracking-[-0.03em] text-ink-950">
                {checkedIn}
                <span className="ml-1 text-[15px] font-medium text-slate-400">/ {enrolled}</span>
              </p>
            </div>
            <div className="card px-4 py-4">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-medium text-slate-500">Enrolled</p>
                <Users className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-[28px] font-semibold tabular-nums tracking-[-0.03em] text-ink-950">
                {enrolled}
              </p>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="register-heading" className="text-[15px] font-semibold text-ink-950">
                  Live register
                </h2>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  {registerError ? "Last refresh failed" : "Updates every 15 seconds"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-9 px-2.5"
                  loading={busy === "register"}
                  onClick={() => void refreshRegister(true)}
                  aria-label="Refresh register"
                  title="Refresh register"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                </Button>
                <a
                  href={`/api/sessions/${session.id}/export`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold text-ink-800 transition hover:bg-mist"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  CSV
                </a>
              </div>
            </div>

            <div className="border-b border-line px-4 py-3">
              <label htmlFor="register-search" className="sr-only">
                Search this register
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="register-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name or registration number"
                  className="input !mt-0 !py-2 pl-9 text-[13px]"
                />
              </div>
            </div>

            {registerError && (
              <div className="border-b border-line px-4 py-3">
                <Alert tone="warning" title="Register could not be refreshed">
                  {registerError}
                </Alert>
              </div>
            )}

            {students.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No enrolled students"
                  body="This course has no active enrolments, so there is no register to display. Ask an administrator to check the course roster."
                />
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No matching student"
                  body="Clear the search to see the full register."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left">
                  <caption className="sr-only">
                    Attendance register for {session.course_code}
                  </caption>
                  <thead>
                    <tr className="border-b border-line bg-mist/40 text-[11px] uppercase tracking-wide text-slate-500">
                      <th scope="col" className="px-4 py-2.5 font-semibold">Student</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">Checked in</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">Distance</th>
                      <th scope="col" className="px-4 py-2.5 font-semibold">Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((student) => (
                      <tr key={student.student_id} className="text-[13px]">
                        <td className="px-4 py-3">
                          <span className="block font-semibold text-ink-950">
                            {student.display_name}
                          </span>
                          <span className="mt-0.5 block font-mono text-[11px] text-slate-500">
                            {student.registration_number ?? student.username}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <StatusPill status={student.attendance_status} />
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {student.checked_in_at ? formatTime(student.checked_in_at) : "—"}
                        </td>
                        <td className="px-3 py-3 tabular-nums text-slate-600">
                          {student.distance_m === null ? "—" : `${student.distance_m.toFixed(1)} m`}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-600">
                          {student.accuracy_m === null ? "—" : `${student.accuracy_m.toFixed(1)} m`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              Session {formatDateTime(session.starts_at)} – {formatTime(session.ends_at)}
            </span>
            <span className="inline-flex items-center gap-1">
              <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Radius {session.radius_m} m · accuracy ≤ {session.max_accuracy_m} m
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
