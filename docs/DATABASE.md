# Database and data model

## 1. Entities

| Table | Purpose | Key relationships |
|---|---|---|
| `profiles` | Student/lecturer/admin profile; maps to Supabase Auth for staff | One profile per auth user; students have unique username and registration number |
| `courses` | Course master data and lecturer ownership | Lecturer profile FK |
| `course_enrollments` | Student-course membership | Unique `(course_id, student_id)` |
| `classrooms` | Named teaching location with coordinates and default radius | Referenced by sessions |
| `class_sessions` | One class attendance event | Course + classroom + creator |
| `session_qr_tokens` | Hashed short-lived token history | Session FK |
| `attendance` | One student check-in per session | Session + student unique pair |
| `audit_logs` | Security-relevant administrative actions | Actor profile; minimal metadata |

## 2. Integrity rules

- All IDs are UUIDs.
- `profiles.username` and `registration_number` are unique when present.
- Role restricted to `student`, `lecturer`, `admin`.
- Course enrolment is unique per student/course.
- Classroom latitude/longitude are range checked; radius is constrained 10–1000 m.
- Session end must be after start.
- QR token hash is unique; token is revoked/expired server-side.
- Attendance is unique on `(session_id, student_id)`.
- Use `timestamptz` and server-side `now()`.
- Attendance stores distance, accuracy and location capture timestamp, not raw coordinates.

## 3. Security model

The client should not directly insert attendance or query all student records. Edge Functions use a server-side service-role secret held only in Supabase secrets. RLS is enabled on client-exposed tables. Lecturer queries are scoped to courses assigned to the current profile. Admin policies are explicit. Student-facing check-in calls use a narrow Edge Function that returns only its own receipt/outcome.

The prototype identity path matches username + registration number. It must not reveal whether either field individually exists. For production, add verified student authentication and bind check-ins to the authenticated user ID.

## 4. Migrations

The first migration is in `backend/supabase/migrations/0001_initial_schema.sql`. Review and adapt it after the actual Supabase project is initialised. Keep all future schema changes as forward migrations; do not edit an already-applied migration in a shared environment.

## 5. Seed data

Use clearly fictitious entries such as `demo.student01`, `MIU/SE/DEMO001`, `MIU-SEN-301`. Do not use real student personal data. Staff Auth UUIDs need to match the created Supabase Auth users; document the manual/local setup procedure for this mapping.

## 6. Retention

- Do not retain student latitude/longitude in attendance.
- Do not put raw location in application logs, analytics or crash reports.
- Keep only distance, accuracy and capture timestamp needed for an attendance audit.
- Limit access to attendance based on role/course assignment.
- Document a retention period and deletion process before production deployment; the prototype should use minimal fictitious data.
