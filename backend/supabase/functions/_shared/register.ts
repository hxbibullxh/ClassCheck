import { ApiError } from "./http.ts";
import { dbSelect, type SessionRow, type StaffProfile } from "./supabase.ts";

export type RegisterStudent = {
  student_id: string;
  display_name: string;
  username: string;
  registration_number: string | null;
  attendance_status: "present" | "late" | "excused" | "absent";
  checked_in_at: string | null;
  distance_m: number | null;
  accuracy_m: number | null;
  receipt_code: string | null;
};

export type SessionRegister = {
  session_id: string;
  course_code: string;
  course_title: string;
  classroom_name: string;
  status: string;
  starts_at: string;
  ends_at: string;
  radius_m: number;
  max_accuracy_m: number;
  enrolled_count: number;
  checked_in_count: number;
  students: RegisterStudent[];
};

type AttendanceRow = {
  id: string;
  student_id: string;
  checked_in_at: string;
  distance_m: number | string;
  accuracy_m: number | string;
  status: "present" | "late" | "excused";
  receipt_code: string;
  profiles: {
    display_name: string;
    username: string;
    registration_number: string | null;
  } | null;
};

type EnrollmentRow = {
  student_id: string;
  profiles: {
    display_name: string;
    username: string;
    registration_number: string | null;
  } | null;
};

export async function loadSessionRegister(
  session: SessionRow,
  _profile: StaffProfile,
): Promise<SessionRegister> {
  let classroom: { name: string } | null = null;
  try {
    const rows = await dbSelect<{ name: string }>("classrooms", {
      select: "name",
      id: `eq.${session.classroom_id}`,
      limit: "1",
    });
    classroom = rows[0] ?? null;
  } catch {
    throw new ApiError("INTERNAL_ERROR", "The register could not be loaded.", 500, true);
  }

  let attendance: AttendanceRow[];
  try {
    attendance = await dbSelect<AttendanceRow>("attendance", {
      select:
        "id,student_id,checked_in_at,distance_m,accuracy_m,status,receipt_code," +
        "profiles!attendance_student_id_fkey(display_name,username,registration_number)",
      session_id: `eq.${session.id}`,
      order: "checked_in_at.asc",
    });
  } catch {
    throw new ApiError("INTERNAL_ERROR", "The register could not be loaded.", 500, true);
  }

  let enrollments: EnrollmentRow[];
  try {
    enrollments = await dbSelect<EnrollmentRow>("course_enrollments", {
      select:
        "student_id," +
        "profiles!course_enrollments_student_id_fkey(display_name,username,registration_number)",
      course_id: `eq.${session.course_id}`,
      status: "eq.active",
    });
  } catch {
    throw new ApiError("INTERNAL_ERROR", "The register could not be loaded.", 500, true);
  }

  const byStudent = new Map<string, RegisterStudent>();

  for (const enrollment of enrollments) {
    const profile = enrollment.profiles;
    if (!profile) continue;
    byStudent.set(enrollment.student_id, {
      student_id: enrollment.student_id,
      display_name: profile.display_name,
      username: profile.username,
      registration_number: profile.registration_number,
      attendance_status: "absent",
      checked_in_at: null,
      distance_m: null,
      accuracy_m: null,
      receipt_code: null,
    });
  }

  for (const row of attendance) {
    const profile = row.profiles;
    if (!profile) continue;
    byStudent.set(row.student_id, {
      student_id: row.student_id,
      display_name: profile.display_name,
      username: profile.username,
      registration_number: profile.registration_number,
      attendance_status: row.status,
      checked_in_at: row.checked_in_at,
      distance_m: row.distance_m === null ? null : Number(row.distance_m),
      accuracy_m: row.accuracy_m === null ? null : Number(row.accuracy_m),
      receipt_code: row.receipt_code,
    });
  }

  const students = [...byStudent.values()].sort((a, b) =>
    a.display_name.localeCompare(b.display_name)
  );
  const checkedIn = students.filter((student) => student.attendance_status !== "absent").length;

  return {
    session_id: session.id,
    course_code: session.courses.course_code,
    course_title: session.courses.title,
    classroom_name: classroom?.name ?? "Classroom",
    status: session.status,
    starts_at: session.starts_at,
    ends_at: session.ends_at,
    radius_m: session.radius_m,
    max_accuracy_m: session.max_accuracy_m,
    enrolled_count: students.length,
    checked_in_count: checkedIn,
    students,
  };
}
