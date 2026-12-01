"use server";

import { revalidatePath } from "next/cache";
import { fetchFunction, ApiClientError } from "@/lib/api";
import { requireStaffPage, staffAccessToken } from "@/lib/supabase/server";

export type SetVenueState = {
  error: string | null;
  success: string | null;
  fieldErrors: Record<string, string>;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type UpdatedClassroom = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  default_radius_m: number;
  max_accuracy_m: number;
};

function asNumber(value: FormDataEntryValue | null): number {
  return Number(String(value ?? ""));
}

function coordinate(value: FormDataEntryValue | null, min: number, max: number): number | null {
  const parsed = asNumber(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

export async function setVenueAction(
  _previous: SetVenueState,
  formData: FormData,
): Promise<SetVenueState> {
  const { supabase } = await requireStaffPage();
  const token = await staffAccessToken(supabase);
  if (!token) {
    return { error: "Your session expired. Sign in again.", success: null, fieldErrors: {} };
  }

  const classroomId = String(formData.get("classroom_id") ?? "");
  const latitude = coordinate(formData.get("latitude"), -90, 90);
  const longitude = coordinate(formData.get("longitude"), -180, 180);
  const readingAccuracy = asNumber(formData.get("accuracy_m"));
  const radius = asNumber(formData.get("radius_m"));
  const threshold = asNumber(formData.get("max_accuracy_m"));

  const fieldErrors: Record<string, string> = {};
  if (!UUID_RE.test(classroomId)) fieldErrors.classroom_id = "Choose a classroom.";
  if (latitude === null || longitude === null) {
    fieldErrors.location = "Read this device's location before saving the venue.";
  }
  if (!Number.isInteger(radius) || radius < 10 || radius > 1000) {
    fieldErrors.radius_m = "Radius must be a whole number from 10 to 1000 metres.";
  }
  if (!Number.isInteger(threshold) || threshold < 5 || threshold > 250) {
    fieldErrors.max_accuracy_m = "Accuracy must be between 5 and 250 metres.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { error: "Check the highlighted fields and try again.", success: null, fieldErrors };
  }

  try {
    const updated = await fetchFunction<UpdatedClassroom>("set-classroom", {
      token,
      method: "POST",
      body: {
        classroom_id: classroomId,
        // The action runs on the laptop; the coordinates come from the reading
        // captured in the browser that opened this page (the lecturer's phone
        // when the laptop is on its hotspot).
        latitude,
        longitude,
        accuracy_m: Number.isFinite(readingAccuracy) ? readingAccuracy : null,
        radius_m: radius,
        max_accuracy_m: threshold,
      },
    });

    revalidatePath("/venue");
    revalidatePath("/sessions/new");

    return {
      error: null,
      success:
        `${updated.name} is now anchored at ${updated.latitude.toFixed(6)}, ` +
        `${updated.longitude.toFixed(6)} (radius ${updated.default_radius_m} m).`,
      fieldErrors: {},
    };
  } catch (error) {
    if (error instanceof ApiClientError) {
      return { error: error.message, success: null, fieldErrors: {} };
    }
    return {
      error: "The venue could not be saved. Check your connection and try again.",
      success: null,
      fieldErrors: {},
    };
  }
}
