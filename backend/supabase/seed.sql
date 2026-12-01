-- Fictitious ClassCheck demonstration data. Never use real student records.
-- Applied automatically by `supabase db reset`.
--
-- Demo credentials (local development only):
--   Lecturer : lecturer@classcheck.demo  / ClassCheck#2026
--   Lecturer2: lecturer2@classcheck.demo / ClassCheck#2026
--   Admin    : admin@classcheck.demo     / ClassCheck#2026
--   Students : demo.student01 / MIU/SE/DEMO001  (password Student#2026)
--              demo.student02 / MIU/SE/DEMO002
--              demo.student03 / MIU/SE/DEMO003  (deliberately not enrolled)

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111',
   'authenticated', 'authenticated', 'lecturer@classcheck.demo',
   crypt('ClassCheck#2026', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Dr Amara Demo"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222',
   'authenticated', 'authenticated', 'lecturer2@classcheck.demo',
   crypt('ClassCheck#2026', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Dr Femi Demo"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '99999999-9999-4999-8999-999999999999',
   'authenticated', 'authenticated', 'admin@classcheck.demo',
   crypt('ClassCheck#2026', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Demo Administrator"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '33333333-3333-4333-8333-333333333333',
   'authenticated', 'authenticated', 'student01@classcheck.demo',
   crypt('Student#2026', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Ada Demo"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '44444444-4444-4444-8444-444444444444',
   'authenticated', 'authenticated', 'student02@classcheck.demo',
   crypt('Student#2026', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Bola Demo"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '55555555-5555-4555-8555-555555555555',
   'authenticated', 'authenticated', 'student03@classcheck.demo',
   crypt('Student#2026', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Chidi Demo"}', now(), now(), '', '', '', '');

insert into auth.identities (
  id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
)
values
  (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111',
   '{"sub":"11111111-1111-4111-8111-111111111111","email":"lecturer@classcheck.demo","email_verified":"true","phone_verified":"false"}',
   'email', now(), now(), now()),
  (gen_random_uuid(), '22222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222',
   '{"sub":"22222222-2222-4222-8222-222222222222","email":"lecturer2@classcheck.demo","email_verified":"true","phone_verified":"false"}',
   'email', now(), now(), now()),
  (gen_random_uuid(), '99999999-9999-4999-8999-999999999999', '99999999-9999-4999-8999-999999999999',
   '{"sub":"99999999-9999-4999-8999-999999999999","email":"admin@classcheck.demo","email_verified":"true","phone_verified":"false"}',
   'email', now(), now(), now()),
  (gen_random_uuid(), '33333333-3333-4333-8333-333333333333', '33333333-3333-4333-8333-333333333333',
   '{"sub":"33333333-3333-4333-8333-333333333333","email":"student01@classcheck.demo","email_verified":"true","phone_verified":"false"}',
   'email', now(), now(), now()),
  (gen_random_uuid(), '44444444-4444-4444-8444-444444444444', '44444444-4444-4444-8444-444444444444',
   '{"sub":"44444444-4444-4444-8444-444444444444","email":"student02@classcheck.demo","email_verified":"true","phone_verified":"false"}',
   'email', now(), now(), now()),
  (gen_random_uuid(), '55555555-5555-4555-8555-555555555555', '55555555-5555-4555-8555-555555555555',
   '{"sub":"55555555-5555-4555-8555-555555555555","email":"student03@classcheck.demo","email_verified":"true","phone_verified":"false"}',
   'email', now(), now(), now());

insert into public.profiles (id, username, display_name, registration_number, email, role)
values
  ('11111111-1111-4111-8111-111111111111', 'demo.lecturer', 'Dr Amara Demo', null, 'lecturer@classcheck.demo', 'lecturer'),
  ('22222222-2222-4222-8222-222222222222', 'demo.lecturer2', 'Dr Femi Demo', null, 'lecturer2@classcheck.demo', 'lecturer'),
  ('99999999-9999-4999-8999-999999999999', 'demo.admin', 'Demo Administrator', null, 'admin@classcheck.demo', 'admin'),
  ('33333333-3333-4333-8333-333333333333', 'demo.student01', 'Ada Demo', 'MIU/SE/DEMO001', 'student01@classcheck.demo', 'student'),
  ('44444444-4444-4444-8444-444444444444', 'demo.student02', 'Bola Demo', 'MIU/SE/DEMO002', 'student02@classcheck.demo', 'student'),
  ('55555555-5555-4555-8555-555555555555', 'demo.student03', 'Chidi Demo', 'MIU/SE/DEMO003', 'student03@classcheck.demo', 'student');

insert into public.courses (id, course_code, title, lecturer_id)
values
  ('66666666-6666-4666-8666-666666666666', 'MIU-SEN-301', 'Mobile Application Development', '11111111-1111-4111-8111-111111111111'),
  ('77777777-7777-4777-8777-777777777777', 'MIU-SEN-302', 'Database Systems', '22222222-2222-4222-8222-222222222222');

insert into public.course_enrollments (course_id, student_id, status)
values
  ('66666666-6666-4666-8666-666666666666', '33333333-3333-4333-8333-333333333333', 'active'),
  ('66666666-6666-4666-8666-666666666666', '44444444-4444-4444-8444-444444444444', 'active'),
  ('77777777-7777-4777-8777-777777777777', '44444444-4444-4444-8444-444444444444', 'active');

-- Coordinates are fictitious demonstration values, not a real campus location.
insert into public.classrooms (id, name, building, latitude, longitude, default_radius_m, max_accuracy_m)
values
  ('88888888-8888-4888-8888-888888888888', 'Lecture Theatre A', 'Demo Faculty Building', 6.000000, 3.000000, 100, 50),
  ('aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Seminar Room 2', 'Demo Faculty Building', 6.000500, 3.000500, 60, 40);
