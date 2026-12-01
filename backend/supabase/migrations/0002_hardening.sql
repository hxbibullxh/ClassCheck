-- 0002: hardening for server-authoritative check-in.
-- Adds rate limiting, atomic QR issuance/attendance recording and normalises
-- username matching. No raw coordinates are introduced.

-- Usernames are matched case-insensitively by normalising to lower-case.
alter table public.profiles
  add constraint profiles_username_lowercase check (username = lower(username));

create unique index profiles_username_lower_idx on public.profiles (lower(username));

-- Retry correlation only. The (session_id, student_id) unique constraint remains
-- the authoritative duplicate guard.
alter table public.attendance add column if not exists idempotency_key uuid;

create index if not exists attendance_idempotency_idx
  on public.attendance (student_id, idempotency_key)
  where idempotency_key is not null;

-- Server-side fixed-window rate limiter. Keys are hashed before storage; no
-- username, registration number or IP address is retained in clear text.
create table if not exists public.rate_limits (
  key text primary key,
  window_started_at timestamptz not null default now(),
  count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_window_start timestamptz;
begin
  if p_key is null or length(p_key) < 16 then
    raise exception 'invalid rate limit key';
  end if;
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'invalid rate limit configuration';
  end if;

  insert into public.rate_limits as rl (key, window_started_at, count, updated_at)
  values (p_key, now(), 1, now())
  on conflict (key) do update
    set count = case
          when rl.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
          else rl.count + 1
        end,
        window_started_at = case
          when rl.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
          else rl.window_started_at
        end,
        updated_at = now()
  returning rl.count, rl.window_started_at into v_count, v_window_start;

  allowed := v_count <= p_limit;
  remaining := greatest(0, p_limit - v_count);
  reset_at := v_window_start + make_interval(secs => p_window_seconds);
  return next;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer)
  to service_role;

-- Revoke every active token for the session and issue the new one in a single
-- transaction. Raw tokens are never stored; callers pass SHA-256 hex digests.
create or replace function public.issue_session_qr_token(
  p_session_id uuid,
  p_token_hash text,
  p_expires_at timestamptz,
  p_created_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  update public.session_qr_tokens
     set revoked_at = now()
   where session_id = p_session_id
     and revoked_at is null;

  insert into public.session_qr_tokens (session_id, token_hash, expires_at, created_by)
  values (p_session_id, p_token_hash, p_expires_at, p_created_by)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.issue_session_qr_token(uuid, text, timestamptz, uuid)
  from public, anon, authenticated;
grant execute on function public.issue_session_qr_token(uuid, text, timestamptz, uuid)
  to service_role;

-- Atomic, duplicate-safe attendance insert. Returns created = false with the
-- existing row when another request won the race.
create or replace function public.record_attendance(
  p_session_id uuid,
  p_student_id uuid,
  p_distance_m numeric,
  p_accuracy_m numeric,
  p_location_captured_at timestamptz,
  p_idempotency_key uuid default null
)
returns table (
  attendance_id uuid,
  receipt_code text,
  checked_in_at timestamptz,
  created boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_code text;
  v_time timestamptz;
begin
  insert into public.attendance (
    session_id, student_id, distance_m, accuracy_m,
    location_captured_at, idempotency_key
  )
  values (
    p_session_id, p_student_id, p_distance_m, p_accuracy_m,
    p_location_captured_at, p_idempotency_key
  )
  on conflict (session_id, student_id) do nothing
  returning attendance.id, attendance.receipt_code, attendance.checked_in_at
  into v_id, v_code, v_time;

  if v_id is not null then
    attendance_id := v_id;
    receipt_code := v_code;
    checked_in_at := v_time;
    created := true;
    return next;
    return;
  end if;

  select a.id, a.receipt_code, a.checked_in_at
    into v_id, v_code, v_time
    from public.attendance a
   where a.session_id = p_session_id
     and a.student_id = p_student_id;

  attendance_id := v_id;
  receipt_code := v_code;
  checked_in_at := v_time;
  created := false;
  return next;
end;
$$;

revoke all on function public.record_attendance(uuid, uuid, numeric, numeric, timestamptz, uuid)
  from public, anon, authenticated;
grant execute on function public.record_attendance(uuid, uuid, numeric, numeric, timestamptz, uuid)
  to service_role;

comment on table public.rate_limits is
  'Hashed fixed-window counters for public endpoint throttling. Service-role only.';
comment on column public.attendance.idempotency_key is
  'Client-generated retry correlation key. Never used as the duplicate authority.';
