import Link from "next/link";
import { GraduationCap, LayoutDashboard, LogOut, Plus } from "lucide-react";
import { Brand, Button } from "@/components/ui";
import { requireStaffPage } from "@/lib/supabase/server";
import { initials } from "@/lib/format";
import { signOutAction } from "@/app/sign-in/actions";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireStaffPage();

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/dashboard" aria-label="ClassCheck dashboard">
            <Brand />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Portal">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-mist hover:text-ink-900"
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              Dashboard
            </Link>
            <Link
              href="/sessions/new"
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-mist hover:text-ink-900"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New session
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden text-right sm:block">
              <p className="max-w-[180px] truncate text-sm font-semibold text-ink-900">
                {profile.display_name}
              </p>
              <p className="text-[11px] capitalize text-slate-500">
                {profile.role === "admin" ? "Administrator" : "Lecturer"}
              </p>
            </div>
            <span
              aria-hidden="true"
              className="grid h-9 w-9 place-items-center rounded-full border border-line bg-white text-xs font-semibold text-ink-800"
            >
              {initials(profile.display_name)}
            </span>
            <form action={signOutAction}>
              <Button
                type="submit"
                variant="ghost"
                className="min-h-9 px-2.5"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </Button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">{children}</div>

      <nav
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-white/95 px-2 pt-1 backdrop-blur md:hidden"
        aria-label="Portal mobile"
      >
        <Link
          href="/dashboard"
          className="flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600"
        >
          <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
          Dashboard
        </Link>
        <Link
          href="/sessions/new"
          className="flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          New session
        </Link>
        <Link
          href="/privacy"
          className="flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600"
        >
          <GraduationCap className="h-5 w-5" aria-hidden="true" />
          Privacy
        </Link>
      </nav>
    </div>
  );
}
