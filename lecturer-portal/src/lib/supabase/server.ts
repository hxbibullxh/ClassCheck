import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type StaffProfile = {
  id: string;
  display_name: string;
  role: "student" | "lecturer" | "admin";
  username: string;
  email: string | null;
  is_active: boolean;
};

export function supabaseEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env.local.",
    );
  }
  return { url: url.replace(/\/$/, ""), anonKey };
}

export async function createServerSupabase() {
  const { url, anonKey } = supabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot mutate cookies. Middleware refreshes the
          // session on the next request instead.
        }
      },
    },
  });
}

export async function getStaffProfile(): Promise<{
  supabase: Awaited<ReturnType<typeof createServerSupabase>>;
  userId: string;
  profile: StaffProfile;
} | null> {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id,display_name,role,username,email,is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) return null;
  if (profile.role !== "lecturer" && profile.role !== "admin") return null;

  return { supabase, userId: user.id, profile: profile as StaffProfile };
}

export async function requireStaffPage() {
  const result = await getStaffProfile();
  if (!result) redirect("/sign-in?next=/dashboard");
  return result;
}

export async function staffAccessToken(
  supabase: Awaited<ReturnType<typeof createServerSupabase>>,
): Promise<string | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}
