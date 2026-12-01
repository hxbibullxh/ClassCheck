# Backend workspace

Initialise Supabase here using the Supabase CLI. Keep migrations in `supabase/migrations/`, Edge Functions in `supabase/functions/`, and fictitious seed data in a dedicated seed file or Supabase seed configuration.

Privileged values are Supabase secrets, not `.env` files committed to Git. Use local Supabase for development when Docker is available. The migration in `supabase/migrations/0001_initial_schema.sql` is a starter baseline; validate and test RLS policies against the actual local project before deploying.
