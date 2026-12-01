export type Role = "student" | "lecturer" | "admin";

export type Profile = {
  id: string;
  display_name: string;
  role: Role;
  username: string;
};

export type CourseSummary = {
  id: string;
  course_code: string;
  title: string;
  is_active: boolean;
  course_enrollments: { count: number }[] | null;
};

export type SessionSummary = {
  id: string;
  course_id: string;
  classroom_id: string;
  status: "draft" | "open" | "closed";
  starts_at: string;
  ends_at: string;
  radius_m: number;
  max_accuracy_m: number;
  opened_at: string | null;
  closed_at: string | null;
  courses: { course_code: string; title: string };
  classrooms: { name: string };
};

export type RecentSession = SessionSummary & {
  attendance: { count: number }[] | null;
};

export type SessionPreview = {
  session_id: string;
  course_code: string;
  course_title: string;
  lecturer_display_name: string;
  status: "open";
  session_ends_at: string;
  token_expires_at: string;
};

export type CheckInReceipt = {
  status: "RECORDED";
  attendance_id: string;
  receipt_code: string;
  course_code: string;
  checked_in_at: string;
  distance_m: number;
  message: string;
};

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
  status: "draft" | "open" | "closed";
  starts_at: string;
  ends_at: string;
  radius_m: number;
  max_accuracy_m: number;
  enrolled_count: number;
  checked_in_count: number;
  students: RegisterStudent[];
};

export type CreatedSession = {
  session_id: string;
  status: "draft" | "open";
  qr_url: string | null;
  token_expires_at: string | null;
  course_code: string;
  course_title: string;
  classroom_name: string;
  starts_at: string;
  ends_at: string;
  radius_m: number;
  max_accuracy_m: number;
};

export type QrIssue = {
  session_id: string;
  status: "open";
  qr_url: string;
  token_expires_at: string;
};
