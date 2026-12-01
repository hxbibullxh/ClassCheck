import {
  ApiError,
  methodNotAllowed,
  ok,
  preflight,
  readJson,
  requestId,
  respondError,
} from "../_shared/http.ts";
import {
  dbDelete,
  dbInsert,
  dbSelectOne,
  requireStaff,
  writeAudit,
  type SessionRow,
} from "../_shared/supabase.ts";
import { openDraftSession } from "../_shared/qr.ts";
import {
  optionalBoolean,
  parseTimestamp,
  requireInteger,
  requireUuid,
} from "../_shared/validation.ts";

Deno.serve(async (req) => {
  const id = requestId();
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return methodNotAllowed(id, "POST");

  try {
    const profile = await requireStaff(req);
    const body = await readJson(req);

    const courseId = requireUuid(body.course_id, "course_id");
    const classroomId = requireUuid(body.classroom_id, "classroom_id");
    const startsAt = parseTimestamp(body.starts_at, "starts_at");
    const endsAt = parseTimestamp(body.ends_at, "ends_at");
    const radiusM = requireInteger(body.radius_m, "radius_m", 10, 1000);
    const maxAccuracyM = requireInteger(body.max_accuracy_m, "max_accuracy_m", 5, 250);
    const openNow = optionalBoolean(body.open_now);

    if (endsAt.getTime() <= startsAt.getTime()) {
      throw new ApiError("INVALID_REQUEST", "The session end must be after its start.", 400);
    }
    if (endsAt.getTime() - startsAt.getTime() > 24 * 60 * 60 * 1000) {
      throw new ApiError("INVALID_REQUEST", "A session cannot be longer than 24 hours.", 400);
    }

    const course = await dbSelectOne<{
      id: string;
      course_code: string;
      title: string;
      lecturer_id: string;
      is_active: boolean;
    }>("courses", {
      select: "id,course_code,title,lecturer_id,is_active",
      id: `eq.${courseId}`,
    });

    if (!course || !course.is_active) {
      throw new ApiError("COURSE_NOT_FOUND", "That course is not available.", 404);
    }
    if (profile.role !== "admin" && course.lecturer_id !== profile.id) {
      throw new ApiError("FORBIDDEN", "You are not assigned to this course.", 403);
    }

    const classroom = await dbSelectOne<{ id: string; name: string; is_active: boolean }>(
      "classrooms",
      { select: "id,name,is_active", id: `eq.${classroomId}` },
    );

    if (!classroom || !classroom.is_active) {
      throw new ApiError("CLASSROOM_NOT_FOUND", "That classroom is not available.", 404);
    }

    if (openNow && Date.now() >= endsAt.getTime()) {
      throw new ApiError("INVALID_SESSION_WINDOW", "The end time is already in the past.", 400);
    }

    const inserted = await dbInsert<SessionRow>("class_sessions", {
      course_id: courseId,
      classroom_id: classroomId,
      created_by: profile.id,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      radius_m: radiusM,
      max_accuracy_m: maxAccuracyM,
      demo_mode: optionalBoolean(body.demo_mode),
      status: "draft",
    }, "*,courses!inner(id,course_code,title,lecturer_id)");

    if (!inserted) {
      throw new ApiError("INTERNAL_ERROR", "The session could not be created.", 500, true);
    }

    let token: Awaited<ReturnType<typeof openDraftSession>> | null = null;
    if (openNow) {
      try {
        token = await openDraftSession(inserted, profile.id);
      } catch (error) {
        await dbDelete("class_sessions", { id: `eq.${inserted.id}` });
        throw error;
      }
    }

    await writeAudit({
      actorId: profile.id,
      action: "session_created",
      entityType: "class_session",
      entityId: inserted.id,
      metadata: { open_now: openNow, radius_m: radiusM },
    });

    return ok(
      {
        session_id: inserted.id,
        status: openNow ? "open" : "draft",
        qr_url: token?.qrUrl ?? null,
        token_expires_at: token?.expiresAt ?? null,
        course_code: course.course_code,
        course_title: course.title,
        classroom_name: classroom.name,
        starts_at: inserted.starts_at,
        ends_at: inserted.ends_at,
        radius_m: radiusM,
        max_accuracy_m: maxAccuracyM,
        demo_mode: inserted.demo_mode,
      },
      id,
      201,
    );
  } catch (error) {
    return respondError(error, id);
  }
});
