"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { Alert, Button, StatusPill } from "@/components/ui";
import { ApiClientError, fetchFunction } from "@/lib/api";
import {
  geolocationErrorCode,
  getErrorCopy,
  maskRegistrationNumber,
  validateIdentity,
} from "@/lib/checkin";
import { formatCountdown, formatDateTime, formatTime } from "@/lib/format";
import type { CheckInReceipt, SessionPreview } from "@/lib/types";

type Step = "identity" | "verify" | "success";

type Failure = {
  code: string;
  title: string;
  body: string;
  retryable: boolean;
  requestId: string | null;
};

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 0,
    });
  });
}

export function CheckInFlow({
  sessionId,
  token,
  preview,
}: {
  sessionId: string;
  token: string;
  preview: SessionPreview;
}) {
  const [step, setStep] = useState<Step>("identity");
  const [username, setUsername] = useState("");
  const [registration, setRegistration] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    registrationNumber?: string;
  }>({});
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [receipt, setReceipt] = useState<CheckInReceipt | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    function tick() {
      setRemaining(
        Math.floor((new Date(preview.token_expires_at).getTime() - Date.now()) / 1000),
      );
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [preview.token_expires_at]);

  const qrExpired = remaining !== null && remaining <= 0;
  const busy = locating || submitting;

  function continueToVerify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateIdentity(username, registration);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setFailure(null);
    setStep("verify");
  }

  function resetFailure(kind: "retry" | "restart") {
    setFailure(null);
    if (kind === "restart") {
      setStep("identity");
      setReceipt(null);
    }
  }

  async function submitCheckIn() {
    if (busy) return;
    setFailure(null);

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      const copy = getErrorCopy("LOCATION_UNSUPPORTED");
      setFailure({ code: "LOCATION_UNSUPPORTED", ...copy, requestId: null });
      return;
    }

    setLocating(true);
    let position: GeolocationPosition;
    try {
      position = await currentPosition();
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? geolocationErrorCode(error as GeolocationPositionError)
          : "LOCATION_UNAVAILABLE";
      const copy = getErrorCopy(code);
      setFailure({ code, ...copy, requestId: null });
      return;
    } finally {
      setLocating(false);
    }

    setSubmitting(true);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : null;

      const recorded = await fetchFunction<CheckInReceipt>("check-in", {
        method: "POST",
        body: {
          session_id: sessionId,
          qr_token: token,
          username: username.trim(),
          registration_number: registration.trim(),
          location: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy_m: position.coords.accuracy,
            captured_at: new Date(position.timestamp || Date.now()).toISOString(),
          },
          ...(idempotencyKey ? { idempotency_key: idempotencyKey } : {}),
        },
      });

      setReceipt(recorded);
      setStep("success");
    } catch (error) {
      if (error instanceof ApiClientError) {
        const copy = getErrorCopy(error.code);
        setFailure({
          code: error.code,
          title: copy.title,
          body: error.message || copy.body,
          retryable: error.retryable,
          requestId: error.requestId,
        });
      } else {
        const copy = getErrorCopy("NETWORK_ERROR");
        setFailure({ code: "NETWORK_ERROR", ...copy, requestId: null });
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (step === "success" && receipt) {
    return (
      <section className="card animate-fade-up overflow-hidden" aria-labelledby="receipt-heading">
        <div className="bg-success-50 px-6 py-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white text-success-700 shadow-sm">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1
            id="receipt-heading"
            className="mt-4 text-[26px] font-semibold tracking-[-0.03em] text-ink-950"
          >
            Attendance recorded
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {receipt.course_code} · {formatTime(receipt.checked_in_at)}
          </p>
        </div>

        <div className="space-y-4 px-6 py-6">
          <div className="rounded-xl border border-line bg-mist/50 px-4 py-3 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Receipt code
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tracking-wide text-ink-950">
              {receipt.receipt_code}
            </p>
          </div>

          <dl className="space-y-2 text-[13px]">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Student</dt>
              <dd className="text-right font-medium text-ink-900">{username.trim()}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Checked in</dt>
              <dd className="text-right font-medium text-ink-900">
                {formatDateTime(receipt.checked_in_at)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Approximate distance</dt>
              <dd className="text-right font-medium text-ink-900">
                {receipt.distance_m.toFixed(1)} m
              </dd>
            </div>
          </dl>

          <p className="rounded-lg bg-mist/60 px-3 py-2 text-[12px] leading-5 text-slate-500">
            Keep this receipt code. Your lecturer&apos;s register is the official record.
          </p>

          <Button type="button" variant="secondary" className="w-full" onClick={() => window.location.assign("/")}>
            Finished
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4 animate-fade-up">
      <section className="card overflow-hidden" aria-labelledby="session-heading">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="eyebrow">Class attendance</p>
            <h1
              id="session-heading"
              className="mt-1 truncate text-[20px] font-semibold tracking-[-0.02em] text-ink-950"
            >
              {preview.course_code}
            </h1>
            <p className="mt-0.5 truncate text-[13px] text-slate-500">{preview.course_title}</p>
          </div>
          <StatusPill status="open" />
        </div>

        <div className="space-y-1.5 px-5 py-3.5 text-[12px] text-slate-500">
          <p>
            Lecturer <span className="font-medium text-ink-900">{preview.lecturer_display_name}</span>
          </p>
          <p>
            Session ends {formatTime(preview.session_ends_at)} · QR code{" "}
            {qrExpired ? (
              <span className="font-semibold text-danger-700">expired</span>
            ) : (
              <span className="font-semibold text-ink-900">
                expires in {formatCountdown(remaining ?? 0)}
              </span>
            )}
          </p>
        </div>
      </section>

      {qrExpired && !failure && (
        <Alert tone="warning" title="This QR code has expired">
          Ask your lecturer to refresh the code, then scan the new one. You can finish
          entering your details after rescanning.
        </Alert>
      )}

      {step === "identity" && (
        <section className="card p-5 sm:p-6" aria-labelledby="identity-heading">
          <h2 id="identity-heading" className="text-[17px] font-semibold text-ink-950">
            Confirm your identity
          </h2>
          <p className="mt-1 text-[13px] leading-6 text-slate-500">
            Use the same username and registration number your lecturer has on the class
            roster.
          </p>

          <form onSubmit={continueToVerify} className="mt-5 space-y-4" noValidate>
            <div>
              <label htmlFor="username" className="label">
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="input"
                placeholder="e.g. demo.student01"
                aria-invalid={fieldErrors.username ? true : undefined}
                aria-describedby={fieldErrors.username ? "username-error" : undefined}
                disabled={busy}
              />
              {fieldErrors.username && (
                <p id="username-error" className="field-error">
                  {fieldErrors.username}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="registration_number" className="label">
                Registration number
              </label>
              <input
                id="registration_number"
                name="registration_number"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={registration}
                onChange={(event) => setRegistration(event.target.value)}
                className="input"
                placeholder="e.g. MIU/SE/DEMO001"
                aria-invalid={fieldErrors.registrationNumber ? true : undefined}
                aria-describedby={
                  fieldErrors.registrationNumber ? "registration-error" : "registration-hint"
                }
                disabled={busy}
              />
              {fieldErrors.registrationNumber ? (
                <p id="registration-error" className="field-error">
                  {fieldErrors.registrationNumber}
                </p>
              ) : (
                <p id="registration-hint" className="hint">
                  Capitalisation and spacing do not need to match exactly.
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={busy}>
              Continue
            </Button>
          </form>

          <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-slate-400">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            This identifies you against the class roster. It is not a password, so do not
            share your registration number with anyone outside your class.
          </p>
        </section>
      )}

      {step === "verify" && (
        <section className="card p-5 sm:p-6" aria-labelledby="verify-heading">
          <h2 id="verify-heading" className="text-[17px] font-semibold text-ink-950">
            Verify your location
          </h2>

          <dl className="mt-4 space-y-2 rounded-xl border border-line bg-mist/50 px-4 py-3 text-[13px]">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Name</dt>
              <dd className="min-w-0 truncate text-right font-medium text-ink-900">{username.trim()}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Registration</dt>
              <dd className="font-mono text-right font-medium text-ink-900">
                {maskRegistrationNumber(registration)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Course</dt>
              <dd className="text-right font-medium text-ink-900">{preview.course_code}</dd>
            </div>
          </dl>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-accent-500/20 bg-accent-50 px-4 py-3 text-[12px] leading-5 text-accent-700">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              When you tap the button, your browser reads your location once and sends it
              with this check-in. The server compares it with the classroom area. ClassCheck
              does not track you in the background and does not keep your coordinates.
            </p>
          </div>

          {failure && (
            <div className="mt-4">
              <Alert tone="error" title={failure.title} requestId={failure.requestId}>
                {failure.body}
                {!failure.retryable && (
                  <span className="mt-1 block">
                    Scan a current QR code or ask your lecturer for help.
                  </span>
                )}
              </Alert>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                {failure.retryable && (
                  <Button
                    type="button"
                    className="flex-1"
                    loading={busy}
                    onClick={() => void submitCheckIn()}
                  >
                    {busy ? "Trying again…" : "Try again"}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  disabled={busy}
                  onClick={() => resetFailure("restart")}
                >
                  Edit my details
                </Button>
              </div>
            </div>
          )}

          <div className="mt-5 space-y-2">
            <Button
              type="button"
              className="w-full"
              loading={busy}
              disabled={qrExpired}
              onClick={() => void submitCheckIn()}
              icon={!busy ? <MapPin className="h-4 w-4" aria-hidden="true" /> : undefined}
            >
              {locating
                ? "Reading your location…"
                : submitting
                  ? "Checking in…"
                  : "Verify location and mark attendance"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              disabled={busy}
              onClick={() => {
                setFailure(null);
                setStep("identity");
              }}
              icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
            >
              Back
            </Button>
          </div>

          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-5 text-slate-400">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Keep this page open until you see the receipt. If location is unavailable, ask
            your lecturer to check the register.
          </p>
        </section>
      )}

      <p className="text-center text-[11px] leading-5 text-slate-400">
        By checking in you confirm you are attending this class in person.{" "}
        <Link href="/privacy" className="underline decoration-slate-300 underline-offset-2 hover:text-ink-900">
          Privacy notice
        </Link>
      </p>
    </div>
  );
}
