"use client";

import { MapPin, Save, Target } from "lucide-react";
import { useActionState, useState } from "react";
import { Alert, Button } from "@/components/ui";
import { setVenueAction, type SetVenueState } from "@/app/(portal)/venue/actions";

const initialSetVenueState: SetVenueState = {
  error: null,
  success: null,
  fieldErrors: {},
};

type ClassroomOption = {
  id: string;
  name: string;
  building: string | null;
  latitude: number;
  longitude: number;
  default_radius_m: number;
  max_accuracy_m: number;
};

type Fix = {
  latitude: number;
  longitude: number;
  accuracy: number;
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

export function VenueForm({ classrooms }: { classrooms: ClassroomOption[] }) {
  const [state, action, pending] = useActionState(setVenueAction, initialSetVenueState);
  const [classroomId, setClassroomId] = useState(classrooms[0]?.id ?? "");
  const [radius, setRadius] = useState(classrooms[0]?.default_radius_m ?? 100);
  const [accuracy, setAccuracy] = useState(classrooms[0]?.max_accuracy_m ?? 50);
  const [fix, setFix] = useState<Fix | null>(null);
  const [reading, setReading] = useState(false);
  const [readingError, setReadingError] = useState<string | null>(null);

  const selected = classrooms.find((room) => room.id === classroomId);
  const errors = state.fieldErrors;

  function onClassroomChange(value: string) {
    setClassroomId(value);
    const room = classrooms.find((item) => item.id === value);
    if (room) {
      setRadius(room.default_radius_m);
      setAccuracy(room.max_accuracy_m);
    }
  }

  async function locate() {
    if (reading) return;
    setReadingError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setReadingError("This browser cannot share location. Open this page in Chrome or Safari.");
      return;
    }
    setReading(true);
    try {
      const position = await readPosition();
      setFix({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      });
    } catch (caught) {
      setFix(null);
      setReadingError(describeError(caught));
    } finally {
      setReading(false);
    }
  }

  return (
    <form action={action} className="space-y-6" noValidate>
      {state.error && <Alert tone="error" title="Venue not saved">{state.error}</Alert>}
      {state.success && <Alert tone="success" title="Hall anchored">{state.success}</Alert>}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="classroom_id" className="label">
            Hall
          </label>
          <select
            id="classroom_id"
            name="classroom_id"
            value={classroomId}
            onChange={(event) => onClassroomChange(event.target.value)}
            className="input"
            required
            disabled={pending}
          >
            {classrooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
                {room.building ? ` — ${room.building}` : ""}
              </option>
            ))}
          </select>
          {selected && (
            <p className="hint mt-1.5">
              Currently anchored at {selected.latitude.toFixed(6)},{" "}
              {selected.longitude.toFixed(6)}.
            </p>
          )}
          {errors.classroom_id && <p className="field-error">{errors.classroom_id}</p>}
        </div>

        <div className="sm:col-span-2 rounded-xl border border-line bg-mist/50 px-4 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ink-950">This device&apos;s position</p>
              {fix ? (
                <p className="mt-1 font-mono text-[13px] text-slate-600">
                  {fix.latitude.toFixed(6)}, {fix.longitude.toFixed(6)} · ±
                  {fix.accuracy.toFixed(1)} m
                </p>
              ) : (
                <p className="mt-1 text-[13px] text-slate-500">Not read yet.</p>
              )}
            </div>
            <Button
              type="button"
              onClick={locate}
              loading={reading}
              icon={<MapPin className="h-4 w-4" aria-hidden="true" />}
            >
              {fix ? "Read it again" : "Use my current location"}
            </Button>
          </div>
          {fix && fix.accuracy > 250 && (
            <div className="mt-3">
              <Alert tone="warning" title="Coarse reading">
                This looks like a network estimate rather than GPS. Open Google Maps once
                until the blue dot settles, then read it again for a precise pin.
              </Alert>
            </div>
          )}
          {readingError && (
            <div className="mt-3">
              <Alert tone="error" title="Location not available">{readingError}</Alert>
            </div>
          )}
          {errors.location && <p className="field-error mt-2">{errors.location}</p>}
          <input type="hidden" name="latitude" value={fix ? String(fix.latitude) : ""} />
          <input type="hidden" name="longitude" value={fix ? String(fix.longitude) : ""} />
          <input type="hidden" name="accuracy_m" value={fix ? String(fix.accuracy) : ""} />
        </div>

        <div>
          <label htmlFor="radius_m" className="label">
            Geofence radius
          </label>
          <div className="mt-1.5 flex items-center gap-3">
            <input
              id="radius_m"
              name="radius_m"
              type="range"
              min={10}
              max={1000}
              step={10}
              value={radius}
              onChange={(event) => setRadius(Number(event.target.value))}
              className="h-2 w-full accent-accent-500"
              disabled={pending}
            />
            <span className="w-20 rounded-lg border border-line bg-white px-2 py-1 text-center text-sm font-semibold tabular-nums text-ink-900">
              {radius} m
            </span>
          </div>
          <p className="hint">
            <Target className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            How far from the pin a check-in may happen. Default 1000 m for the demo hall.
          </p>
          {errors.radius_m && <p className="field-error">{errors.radius_m}</p>}
        </div>

        <div>
          <label htmlFor="max_accuracy_m" className="label">
            Maximum location accuracy
          </label>
          <select
            id="max_accuracy_m"
            name="max_accuracy_m"
            value={accuracy}
            onChange={(event) => setAccuracy(Number(event.target.value))}
            className="input"
            disabled={pending}
          >
            {[25, 50, 75, 100, 150, 200, 250].map((value) => (
              <option key={value} value={value}>
                {value} m
              </option>
            ))}
          </select>
          <p className="hint">Readings less accurate than this are rejected.</p>
          {errors.max_accuracy_m && <p className="field-error">{errors.max_accuracy_m}</p>}
        </div>
      </div>

      <div className="flex justify-end border-t border-line pt-5">
        <Button
          type="submit"
          loading={pending}
          disabled={!fix}
          icon={<Save className="h-4 w-4" aria-hidden="true" />}
        >
          Set hall location
        </Button>
      </div>
    </form>
  );
}
