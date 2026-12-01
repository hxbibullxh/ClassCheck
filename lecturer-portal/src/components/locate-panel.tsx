"use client";

import { Copy, LocateFixed, RefreshCw, Share2 } from "lucide-react";
import { useState } from "react";
import { Alert, Button } from "@/components/ui";

type Fix = {
  latitude: number;
  longitude: number;
  accuracy: number;
  capturedAt: number;
};

function readPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 30000,
      maximumAge: 0,
    });
  });
}

function describeError(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as GeolocationPositionError).code;
    if (code === 1) {
      return "Location permission was denied. Allow location for this site in your browser settings, then try again.";
    }
    if (code === 2) {
      return "Your device could not provide a location. Turn on Location services and try again.";
    }
    if (code === 3) {
      return "The location request timed out. Move near a window or outdoors, then try again.";
    }
  }
  return "Your location could not be read. Make sure Location services are on, then try again.";
}

export function LocatePanel() {
  const [fix, setFix] = useState<Fix | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function locate() {
    if (busy) return;
    setError(null);
    setCopied(false);

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("This browser cannot share location. Open this page in Chrome or Safari.");
      return;
    }

    setBusy(true);
    try {
      const position = await readPosition();
      setFix({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        capturedAt: position.timestamp || Date.now(),
      });
    } catch (caught) {
      setFix(null);
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  function locationText(): string {
    if (!fix) return "";
    return [
      "ClassCheck location",
      `Latitude: ${fix.latitude.toFixed(6)}`,
      `Longitude: ${fix.longitude.toFixed(6)}`,
      `Accuracy: ${fix.accuracy.toFixed(1)} m`,
    ].join("\n");
  }

  async function copy() {
    if (!fix) return;
    try {
      await navigator.clipboard.writeText(locationText());
      setCopied(true);
    } catch {
      setError("Could not copy automatically. Select the numbers and copy them manually.");
    }
  }

  async function share() {
    if (!fix) return;
    if (typeof navigator.share !== "function") {
      await copy();
      return;
    }
    try {
      await navigator.share({ title: "ClassCheck location", text: locationText() });
    } catch {
      // The user dismissed the share sheet; nothing to report.
    }
  }

  const tone =
    fix === null ? null : fix.accuracy <= 100 ? "success" : fix.accuracy <= 250 ? "warning" : "error";

  return (
    <section className="card p-6 sm:p-8" aria-labelledby="locate-heading">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-accent-50 text-accent-700">
        <LocateFixed className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1
        id="locate-heading"
        className="mt-4 text-[24px] font-semibold tracking-[-0.03em] text-ink-950"
      >
        Check this device&apos;s location
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        This reads one foreground location fix so you can confirm the phone is in the right
        place. Nothing is sent to the server or stored.
      </p>

      <div className="mt-5">
        <Button
          type="button"
          onClick={locate}
          loading={busy}
          icon={<LocateFixed className="h-4 w-4" aria-hidden="true" />}
          className="w-full"
        >
          {fix ? "Read my location again" : "Read my location"}
        </Button>
      </div>

      {error && (
        <div className="mt-4">
          <Alert tone="error" title="Location not available">
            {error}
          </Alert>
        </div>
      )}

      {fix && (
        <div className="mt-5 space-y-4">
          <div className="rounded-xl border border-line bg-mist/50 px-4 py-4">
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Latitude</dt>
                <dd className="font-mono text-base font-semibold text-ink-950">
                  {fix.latitude.toFixed(6)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Longitude</dt>
                <dd className="font-mono text-base font-semibold text-ink-950">
                  {fix.longitude.toFixed(6)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Accuracy</dt>
                <dd className="font-mono text-base font-semibold text-ink-950">
                  {fix.accuracy.toFixed(1)} m
                </dd>
              </div>
            </dl>
          </div>

          {tone === "success" && (
            <Alert tone="success" title="Good GPS fix">
              This is precise enough for a classroom check-in.
            </Alert>
          )}
          {tone === "warning" && (
            <Alert tone="warning" title="Usable, but not very precise">
              This may work if the classroom accuracy limit is 250 m. For a better fix, move
              near a window or outdoors and read it again.
            </Alert>
          )}
          {tone === "error" && (
            <Alert tone="error" title="Too coarse for check-in">
              This looks like a network estimate, not GPS. Turn on Location and Precise
              Location for this browser, move outdoors or near a window, then read it again.
            </Alert>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="secondary"
              onClick={copy}
              icon={<Copy className="h-4 w-4" aria-hidden="true" />}
              className="flex-1"
            >
              {copied ? "Copied" : "Copy coordinates"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={share}
              icon={<Share2 className="h-4 w-4" aria-hidden="true" />}
              className="flex-1"
            >
              Share
            </Button>
          </div>

          <p className="text-[11px] leading-5 text-slate-400">
            Send these numbers to your lecturer. They will set the classroom to this point.
            Accuracy is a radius: smaller is better.
          </p>
        </div>
      )}

      <p className="mt-6 flex items-center gap-1.5 text-[11px] leading-5 text-slate-400">
        <RefreshCw className="h-3 w-3" aria-hidden="true" />
        One reading only. This page never tracks you in the background.
      </p>
    </section>
  );
}
