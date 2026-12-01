# Lecturer portal and web check-in workspace

Generate a Next.js App Router + TypeScript application here. It hosts the authenticated lecturer dashboard and the public, narrowly scoped student `/check-in` fallback used when a QR is scanned with the normal phone camera.

Keep Supabase service-role access exclusively in Supabase Edge Functions. The Next.js application may use public anon/publishable key and authenticated sessions, with RLS and Edge Function role checks.

Production geolocation needs HTTPS. The `/check-in` route must not accept arbitrary URLs or bypass server location validation.
