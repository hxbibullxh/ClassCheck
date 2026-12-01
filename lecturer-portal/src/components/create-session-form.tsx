"use client";

import { useActionState, useState } from "react";
import { CalendarPlus, MapPin, Radio, Target } from "lucide-react";
import { Alert, Button } from "@/components/ui";
import {
  createSessionAction,
  type CreateSessionState,
} from "@/app/(portal)/sessions/new/actions";

const initialCreateSessionState: CreateSessionState = { error: null, fieldErrors: {} };

type CourseOption = { id: string; course_code: string; title: string };
type ClassroomOption = {
  id: string;
  name: string;
  building: string | null;
  default_radius_m: number;
  max_accuracy_m: number;
};

export function CreateSessionForm({
  courses,
  classrooms,
  defaultCourseId,
  defaultStartsAt,
  defaultEndsAt,
}: {
  courses: CourseOption[];
  classrooms: ClassroomOption[];
  defaultCourseId: string;
  defaultStartsAt: string;
  defaultEndsAt: string;
}) {
  const [state, action, pending] = useActionState(
    createSessionAction,
    initialCreateSessionState,
  );
  const [classroomId, setClassroomId] = useState(classrooms[0]?.id ?? "");
  const [radius, setRadius] = useState(classrooms[0]?.default_radius_m ?? 100);
  const [accuracy, setAccuracy] = useState(classrooms[0]?.max_accuracy_m ?? 50);

  const selectedClassroom = classrooms.find((room) => room.id === classroomId);
  const errors = state.fieldErrors;

  function onClassroomChange(value: string) {
    setClassroomId(value);
    const room = classrooms.find((item) => item.id === value);
    if (room) {
      setRadius(room.default_radius_m);
      setAccuracy(room.max_accuracy_m);
    }
  }

  return (
    <form action={action} className="space-y-6" noValidate>
      {state.error && (
        <Alert tone="error" title="Session not created">
          {state.error}
        </Alert>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2 rounded-xl border border-line bg-mist/50 px-4 py-3">
          <label htmlFor="demo_mode" className="flex cursor-pointer items-start gap-3">
            <input
              id="demo_mode"
              name="demo_mode"
              type="checkbox"
              value="true"
              className="mt-0.5 h-4 w-4 accent-accent-500"
              disabled={pending}
            />
            <span>
              <span className="text-sm font-semibold text-ink-950">Simulation mode</span>
              <span className="mt-0.5 block text-[13px] leading-5 text-slate-500">
                Demo only: check-in skips the location check (distance, accuracy and
                freshness) but still verifies the QR code, identity and enrolment. Recorded
                distance shows 0 m. Untick it for a real venue check.
              </span>
            </span>
          </label>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="course_id" className="label">
            Course
          </label>
          <select
            id="course_id"
            name="course_id"
            defaultValue={defaultCourseId}
            className="input"
            required
            disabled={pending}
          >
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.course_code} — {course.title}
              </option>
            ))}
          </select>
          {errors.course_id && <p className="field-error">{errors.course_id}</p>}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="classroom_id" className="label">
            Classroom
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
          <p className="hint">
            <MapPin className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            The server compares each check-in against this room&apos;s configured point.
            Coordinates are never shown to students.
          </p>
          {errors.classroom_id && <p className="field-error">{errors.classroom_id}</p>}
        </div>

        <div>
          <label htmlFor="starts_at" className="label">
            Starts
          </label>
          <input
            id="starts_at"
            name="starts_at"
            type="datetime-local"
            defaultValue={defaultStartsAt}
            className="input"
            required
            disabled={pending}
          />
          {errors.starts_at && <p className="field-error">{errors.starts_at}</p>}
        </div>

        <div>
          <label htmlFor="ends_at" className="label">
            Ends
          </label>
          <input
            id="ends_at"
            name="ends_at"
            type="datetime-local"
            defaultValue={defaultEndsAt}
            className="input"
            required
            disabled={pending}
          />
          {errors.ends_at && <p className="field-error">{errors.ends_at}</p>}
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
            Default 100 m. Allowed 10–1000 m.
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
          <p className="hint">
            Readings less accurate than this are rejected. Default 50 m.
          </p>
          {errors.max_accuracy_m && <p className="field-error">{errors.max_accuracy_m}</p>}
        </div>
      </div>

      {selectedClassroom && (
        <div className="rounded-xl border border-line bg-mist/60 px-4 py-3 text-[13px] leading-6 text-slate-600">
          <span className="font-semibold text-ink-900">{selectedClassroom.name}</span>{" "}
          defaults to a {selectedClassroom.default_radius_m} m radius and{" "}
          {selectedClassroom.max_accuracy_m} m accuracy threshold. You can adjust both for
          this session.
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Button
          type="submit"
          name="intent"
          value="draft"
          variant="secondary"
          loading={pending}
          icon={<CalendarPlus className="h-4 w-4" aria-hidden="true" />}
        >
          Create draft
        </Button>
        <Button
          type="submit"
          name="intent"
          value="open"
          loading={pending}
          icon={<Radio className="h-4 w-4" aria-hidden="true" />}
        >
          Create and open now
        </Button>
      </div>
      <p className="text-right text-[11px] text-slate-400">
        Opening now requires the end time to be in the future.
      </p>
    </form>
  );
}
