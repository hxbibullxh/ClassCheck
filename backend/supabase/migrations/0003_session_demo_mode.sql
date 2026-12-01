-- Session-scoped simulation mode.
--
-- When demo_mode is true, check-in skips the location-based validations
-- (staleness, accuracy and radius) while keeping every identity, enrolment,
-- QR and rate-limit check. Attendance rows record a simulated distance of 0
-- metres. The lecturer opts in per session from the portal form; the flag is
-- never client-controlled. See ADR-019 in docs/DECISIONS.md.

alter table public.class_sessions
  add column if not exists demo_mode boolean not null default false;

comment on column public.class_sessions.demo_mode is
  'Simulation mode: check-in skips location validations for demo sessions.';
