-- ClassCheck initial schema baseline.
-- Apply only after initialising Supabase. Review RLS policies and Auth profile provisioning
-- against the exact Supabase project configuration before a public deployment.

create extension if not exists pgcrypto;

create type public.app_role as enum ('student', 'lecturer', 'admin');
create type public.session_status as enum ('draft', 'open', 'closed');
create type public.attendance_status as enum ('present', 'late', 'excused');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  registration_number text unique,
  email text,
  role public.app_role not null default 'student',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_nonempty check (length(trim(username)) between 2 and 50),
  constraint display_name_nonempty check (length(trim(display_name)) between 2 and 100)
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  course_code text not null unique,
  title text not null,
  lecturer_id uuid not null references public.profiles(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.course_enrollments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  unique (course_id, student_id)
);

create table public.classrooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  building text,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  default_radius_m integer not null default 100 check (default_radius_m between 10 and 1000),
  max_accuracy_m integer not null default 50 check (max_accuracy_m between 5 and 250),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id),
  classroom_id uuid not null references public.classrooms(id),
  created_by uuid not null references public.profiles(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  radius_m integer not null check (radius_m between 10 and 1000),
  max_accuracy_m integer not null default 50 check (max_accuracy_m between 5 and 250),
  max_location_age_seconds integer not null default 60 check (max_location_age_seconds between 10 and 300),
  status public.session_status not null default 'draft',
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  closed_at timestamptz,
  constraint valid_session_window check (ends_at > starts_at)
);

create table public.session_qr_tokens (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.class_sessions(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid not null references public.profiles(id)
);

create index session_qr_tokens_active_idx
  on public.session_qr_tokens(session_id, expires_at desc)
  where revoked_at is null;

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.class_sessions(id) on delete cascade,
  student_id uuid not null references public.profiles(id),
  checked_in_at timestamptz not null default now(),
  distance_m numeric(8,2) not null check (distance_m >= 0),
  accuracy_m numeric(8,2) not null check (accuracy_m >= 0),
  location_captured_at timestamptz not null,
  method text not null default 'qr_geofence' check (method in ('qr_geofence', 'lecturer_override')),
  status public.attendance_status not null default 'present',
  receipt_code text not null unique default encode(gen_random_bytes(8), 'hex'),
  created_at timestamptz not null default now(),
  unique (session_id, student_id)
);

create index attendance_student_time_idx
  on public.attendance(student_id, checked_in_at desc);
create index attendance_session_time_idx
  on public.attendance(session_id, checked_in_at asc);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- updated_at maintenance helper
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Enable RLS on all application tables. Privileged Edge Functions may use the service role,
-- but direct client operations should remain denied unless a least-privilege policy is added.
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.course_enrollments enable row level security;
alter table public.classrooms enable row level security;
alter table public.class_sessions enable row level security;
alter table public.session_qr_tokens enable row level security;
alter table public.attendance enable row level security;
alter table public.audit_logs enable row level security;

-- Authenticated users can read their own profile only.
create policy "profiles_select_own"
on public.profiles for select to authenticated
using (id = auth.uid());

-- Lecturer/admin read access is deliberately limited to courses assigned to them;
-- admin access is explicit. Students do not receive broad roster or register access.
create policy "courses_select_assigned_or_admin"
on public.courses for select to authenticated
using (
  lecturer_id = auth.uid()
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

create policy "classrooms_select_staff"
on public.classrooms for select to authenticated
using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('lecturer', 'admin'))
);

create policy "sessions_select_assigned_or_admin"
on public.class_sessions for select to authenticated
using (
  exists (
    select 1 from public.courses c
    where c.id = course_id and (c.lecturer_id = auth.uid()
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  )
);

create policy "enrollments_select_staff_assigned_or_admin"
on public.course_enrollments for select to authenticated
using (
  exists (
    select 1 from public.courses c
    where c.id = course_id and (c.lecturer_id = auth.uid()
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  )
);

create policy "attendance_select_staff_assigned_or_admin"
on public.attendance for select to authenticated
using (
  exists (
    select 1 from public.class_sessions s
    join public.courses c on c.id = s.course_id
    where s.id = session_id and (c.lecturer_id = auth.uid()
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  )
);

create policy "audit_logs_select_admin"
on public.audit_logs for select to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

-- No direct client insert/update/delete policies are created for attendance, QR tokens,
-- sessions or audit logs. Use validated Edge Functions for privileged writes.
-- Do not expose session_qr_tokens to client roles.

comment on table public.attendance is
  'Server-confirmed attendance. Raw latitude/longitude must never be persisted here.';
comment on column public.attendance.distance_m is 'Server-computed distance to configured classroom point, in metres.';
comment on column public.attendance.accuracy_m is 'Reported location accuracy radius, in metres.';
