"use server";

import { redirect } from "next/navigation";
import { fetchFunction, ApiClientError } from "@/lib/api";
import { saveQrCookie } from "@/lib/qr-cookie";
import { requireStaffPage, staffAccessToken } from "@/lib/supabase/server";
import type { CreatedSession } from "@/lib/types";

export type CreateSessionState = {
  error: string | null;
  fieldErrors: Record<string, string>;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asNumber(value: FormDataEntryValue | null): number {
  return Number(String(value ?? ""));
}

export async function createSessionAction(
  _previous: CreateSessionState,
  formData: FormData,
): Promise<CreateSessionState> {
  const { supabase, profile, userId } = await requireStaffPage();
  const token = await staffAccessToken(supabase);
  if (!token) {
    return { error: "Your session expired. Sign in again.", fieldErrors: {} };
  }

  const courseId = String(formData.get("course_id") ?? "");
  const classroomId = String(formData.get("classroom_id") ?? "");
  const startsRaw = String(formData.get("starts_at") ?? "");
  const endsRaw = String(formData.get("ends_at") ?? "");
  const radius = asNumber(formData.get("radius_m"));
  const accuracy = asNumber(formData.get("max_accuracy_m"));
  const intent = String(formData.get("intent") ?? "draft");
  const openNow = intent === "open";
  const demoMode = String(formData.get("demo_mode") ?? "") === "true";

  const fieldErrors: Record<string, string> = {};

  if (!UUID_RE.test(courseId)) fieldErrors.course_id = "Choose one of your courses.";
  if (!UUID_RE.test(classroomId)) fieldErrors.classroom_id = "Choose a classroom.";

  const submittedStartsAt = new Date(startsRaw);
  const endsAt = new Date(endsRaw);
  // "Create and open now" must be live immediately. The form's default start is
  // rounded up to the next five-minute mark for scheduled drafts; reusing that
  // future time here would reject scans until the clock reached it.
  const startsAt = openNow ? new Date() : submittedStartsAt;
  if (!startsRaw || Number.isNaN(submittedStartsAt.getTime())) {
    fieldErrors.starts_at = "Choose a valid start date and time.";
  }
  if (!endsRaw || Number.isNaN(endsAt.getTime())) {
    fieldErrors.ends_at = "Choose a valid end date and time.";
  }
  if (
    !fieldErrors.starts_at &&
    !fieldErrors.ends_at &&
    endsAt.getTime() <= startsAt.getTime()
  ) {
    fieldErrors.ends_at = "The end time must be after the start time.";
  }
  if (!Number.isInteger(radius) || radius < 10 || radius > 1000) {
    fieldErrors.radius_m = "Radius must be a whole number from 10 to 1000 metres.";
  }
  if (!Number.isInteger(accuracy) || accuracy < 5 || accuracy > 250) {
    fieldErrors.max_accuracy_m = "Accuracy must be between 5 and 250 metres.";
  }
  if (openNow && !Number.isNaN(endsAt.getTime()) && endsAt.getTime() <= Date.now()) {
    fieldErrors.ends_at = "To open now, the end time must be in the future.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { error: "Check the highlighted fields and try again.", fieldErrors };
  }

  // Confirm the chosen course is within the caller's RLS-visible set. Edge
  // Functions repeat the ownership check with the service role.
  const { data: course } = await supabase
    .from("courses")
    .select("id,lecturer_id")
    .eq("id", courseId)
    .maybeSingle();

  if (!course) {
    return { error: null, fieldErrors: { course_id: "That course is not assigned to you." } };
  }
  if (profile.role !== "admin" && course.lecturer_id !== userId) {
    return { error: null, fieldErrors: { course_id: "That course is not assigned to you." } };
  }

  let created: CreatedSession;
  try {
    created = await fetchFunction<CreatedSession>("create-session", {
      token,
      method: "POST",
      body: {
        course_id: courseId,
        classroom_id: classroomId,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        radius_m: radius,
        max_accuracy_m: accuracy,
        demo_mode: demoMode,
        open_now: openNow,
      },
    });
  } catch (error) {
    if (error instanceof ApiClientError) {
      return { error: error.message, fieldErrors: {} };
    }
    return {
      error: "The session could not be created. Check your connection and try again.",
      fieldErrors: {},
    };
  }

  if (openNow && created.qr_url && created.token_expires_at) {
    await saveQrCookie(created.session_id, created.qr_url, created.token_expires_at);
  }

  redirect(`/sessions/${created.session_id}`);
}
