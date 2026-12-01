import {
  ApiError,
  methodNotAllowed,
  ok,
  preflight,
  readJson,
  requestId,
  respondError,
} from "../_shared/http.ts";
import { dbSelectOne, dbUpdate, requireStaff, writeAudit } from "../_shared/supabase.ts";
import { requireInteger, requireNumber, requireUuid } from "../_shared/validation.ts";

type ClassroomRow = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  default_radius_m: number;
  max_accuracy_m: number;
  is_active: boolean;
};

Deno.serve(async (req) => {
  const id = requestId();
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return methodNotAllowed(id, "POST");

  try {
    const profile = await requireStaff(req);
    const body = await readJson(req);

    const classroomId = requireUuid(body.classroom_id, "classroom_id");
    const latitude = requireNumber(body.latitude, "latitude", -90, 90);
    const longitude = requireNumber(body.longitude, "longitude", -180, 180);
    const radiusM = requireInteger(body.radius_m, "radius_m", 10, 1000);
    const maxAccuracyM = requireInteger(body.max_accuracy_m, "max_accuracy_m", 5, 250);
    // The reading's own accuracy is demo metadata for the audit trail only; it
    // never becomes a student-facing location record.
    const accuracyM =
      body.accuracy_m === undefined || body.accuracy_m === null
        ? null
        : requireNumber(body.accuracy_m, "accuracy_m", 0, 20_000_000);

    const classroom = await dbSelectOne<ClassroomRow>("classrooms", {
      select: "id,name,latitude,longitude,default_radius_m,max_accuracy_m,is_active",
      id: `eq.${classroomId}`,
    });
    if (!classroom || !classroom.is_active) {
      throw new ApiError("CLASSROOM_NOT_FOUND", "That classroom is not available.", 404);
    }

    const updated = await dbUpdate<ClassroomRow>(
      "classrooms",
      { id: `eq.${classroomId}`, is_active: "eq.true" },
      {
        latitude,
        longitude,
        default_radius_m: radiusM,
        max_accuracy_m: maxAccuracyM,
      },
      "id,name,latitude,longitude,default_radius_m,max_accuracy_m",
    );
    if (updated.length === 0) {
      throw new ApiError("INTERNAL_ERROR", "The classroom could not be updated.", 500, true);
    }

    await writeAudit({
      actorId: profile.id,
      action: "classroom_location_updated",
      entityType: "classroom",
      entityId: classroomId,
      metadata: {
        reading_accuracy_m: accuracyM,
        previous_latitude: classroom.latitude,
        previous_longitude: classroom.longitude,
      },
    });

    return ok({ ...updated[0], reading_accuracy_m: accuracyM }, id);
  } catch (error) {
    return respondError(error, id);
  }
});
