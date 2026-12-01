import {
  ApiError,
  methodNotAllowed,
  ok,
  preflight,
  readJson,
  requestId,
  respondError,
} from "../_shared/http.ts";
import { dbRpc, dbSelect, dbSelectOne } from "../_shared/supabase.ts";
import { enforceRateLimit } from "../_shared/qr.ts";
import {
  haversineMeters,
  normalizeRegistrationNumber,
  normalizeUsername,
  requireTokenShape,
  requireUuid,
  sha256Hex,
  validateLocation,
} from "../_shared/validation.ts";

const MAX_LOCATION_CLOCK_SKEW_MS = 15000;

Deno.serve(async (req) => {
  const id = requestId();
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return methodNotAllowed(id, "POST");

  try {
    const body = await readJson(req);

    const sessionId = requireUuid(body.session_id, "session_id");
    const rawToken = requireTokenShape(body.qr_token);
    const username = normalizeUsername(body.username);
    const registrationNumber = normalizeRegistrationNumber(body.registration_number);
    const location = validateLocation(body.location);

    let idempotencyKey: string | null = null;
    if (body.idempotency_key !== undefined && body.idempotency_key !== null) {
      idempotencyKey = requireUuid(body.idempotency_key, "idempotency_key");
    }

    const rateKey = await sha256Hex(
      `checkin|${sessionId}|${username}|${registrationNumber}`,
    );
    const rateLimit = Number(Deno.env.get("CHECKIN_RATE_LIMIT") ?? "20");
    await enforceRateLimit(
      rateKey,
      Number.isFinite(rateLimit) ? Math.max(1, rateLimit) : 20,
      60,
    );

    const student = await dbSelectOne<{
      id: string;
      display_name: string;
      role: string;
      is_active: boolean;
    }>("profiles", {
      select: "id,display_name,role,is_active",
      username: `eq.${username}`,
      registration_number: `eq.${registrationNumber}`,
      role: "eq.student",
      is_active: "eq.true",
    });

    if (!student) {
      throw new ApiError(
        "IDENTITY_OR_ENROLMENT_INVALID",
        "Your details did not match an active enrolment for this class. Check your username and registration number, or contact your lecturer.",
        403,
      );
    }

    const session = await dbSelectOne<{
      id: string;
      course_id: string;
      classroom_id: string;
      status: string;
      starts_at: string;
      ends_at: string;
      radius_m: number;
      max_accuracy_m: number;
      max_location_age_seconds: number;
      demo_mode: boolean;
      courses: { course_code: string; lecturer_id: string };
    }>("class_sessions", {
      select:
        "id,course_id,classroom_id,status,starts_at,ends_at,radius_m," +
        "max_accuracy_m,max_location_age_seconds,demo_mode,courses!inner(course_code,lecturer_id)",
      id: `eq.${sessionId}`,
    });

    if (!session) {
      throw new ApiError("SESSION_NOT_FOUND", "That class session was not found.", 404);
    }

    const now = Date.now();
    if (
      session.status !== "open" ||
      now < new Date(session.starts_at).getTime() ||
      now > new Date(session.ends_at).getTime()
    ) {
      throw new ApiError(
        "SESSION_CLOSED",
        "This attendance session is closed. Ask your lecturer whether it is still open.",
        409,
      );
    }

    const tokenHash = await sha256Hex(rawToken);
    const tokenRow = await dbSelectOne<{
      id: string;
      revoked_at: string | null;
      expires_at: string;
    }>("session_qr_tokens", {
      select: "id,revoked_at,expires_at",
      token_hash: `eq.${tokenHash}`,
      session_id: `eq.${sessionId}`,
    });

    if (
      !tokenRow ||
      tokenRow.revoked_at !== null ||
      new Date(tokenRow.expires_at).getTime() <= now
    ) {
      throw new ApiError(
        "INVALID_OR_EXPIRED_QR",
        "This QR code has expired or been replaced. Scan the current code.",
        422,
      );
    }

    const enrollment = await dbSelectOne<{ id: string }>("course_enrollments", {
      select: "id",
      course_id: `eq.${session.course_id}`,
      student_id: `eq.${student.id}`,
      status: "eq.active",
    });

    if (!enrollment) {
      throw new ApiError(
        "IDENTITY_OR_ENROLMENT_INVALID",
        "Your details did not match an active enrolment for this class. Check your username and registration number, or contact your lecturer.",
        403,
      );
    }

    // Simulation mode (ADR-019) skips the location-based validations while
    // keeping every identity, enrolment, QR and rate-limit check. The recorded
    // distance is a simulated 0 metres; the reported fix is still shape-checked.
    let distanceM: number;
    let recordedAccuracyM: number;
    if (session.demo_mode) {
      distanceM = 0;
      recordedAccuracyM = 0;
    } else {
      const capturedAtMs = location.capturedAt.getTime();
      const ageMs = now - capturedAtMs;
      if (ageMs > session.max_location_age_seconds * 1000 || ageMs < -MAX_LOCATION_CLOCK_SKEW_MS) {
        throw new ApiError(
          "STALE_LOCATION",
          "Your location reading is too old. Capture your location again and resubmit.",
          422,
          true,
        );
      }

      if (location.accuracyM > session.max_accuracy_m) {
        throw new ApiError(
          "LOW_LOCATION_ACCURACY",
          "Your location reading is not accurate enough. Move to a clearer area and try again.",
          422,
          true,
        );
      }

      const classroomRows = await dbSelect<{ latitude: number; longitude: number }>("classrooms", {
        select: "latitude,longitude",
        id: `eq.${session.classroom_id}`,
      });
      const classroom = classroomRows[0];

      if (!classroom) {
        throw new ApiError("INTERNAL_ERROR", "The check-in could not be processed.", 500, true);
      }

      distanceM = haversineMeters(
        location.latitude,
        location.longitude,
        classroom.latitude,
        classroom.longitude,
      );

      if (distanceM > session.radius_m) {
        throw new ApiError(
          "OUTSIDE_RADIUS",
          "You appear to be outside the allowed classroom area. Move closer and try again, or contact your lecturer.",
          422,
          true,
        );
      }

      recordedAccuracyM = Number(location.accuracyM.toFixed(2));
    }

    let recorded: unknown;
    try {
      recorded = await dbRpc("record_attendance", {
        p_session_id: sessionId,
        p_student_id: student.id,
        p_distance_m: Number(distanceM.toFixed(2)),
        p_accuracy_m: recordedAccuracyM,
        p_location_captured_at: location.capturedAt.toISOString(),
        p_idempotency_key: idempotencyKey,
      });
    } catch {
      throw new ApiError("INTERNAL_ERROR", "The attendance record could not be saved.", 500, true);
    }

    const row = (Array.isArray(recorded) ? recorded[0] : recorded) as {
      attendance_id?: string;
      receipt_code?: string;
      checked_in_at?: string;
      created?: boolean;
    } | undefined;

    if (!row) {
      throw new ApiError("INTERNAL_ERROR", "The attendance record could not be saved.", 500, true);
    }
    if (!row.created) {
      throw new ApiError(
        "ALREADY_RECORDED",
        "Attendance for this session has already been recorded for this student.",
        409,
      );
    }

    return ok(
      {
        status: "RECORDED",
        attendance_id: row.attendance_id,
        receipt_code: row.receipt_code,
        course_code: session.courses.course_code,
        checked_in_at: row.checked_in_at,
        distance_m: Number(distanceM.toFixed(1)),
        demo_mode: session.demo_mode,
        message: session.demo_mode
          ? "Attendance recorded (simulation mode: the location check was skipped)."
          : "Attendance recorded successfully.",
      },
      id,
      201,
    );
  } catch (error) {
    return respondError(error, id);
  }
});
