import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, MapPin, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/ui";
import { SignInForm } from "@/components/sign-in-form";
import { getStaffProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sign in" };

const facts = [
  { icon: CheckCircle2, text: "Short-lived QR codes, refreshed by the lecturer" },
  { icon: MapPin, text: "One foreground location check per attendance submission" },
  { icon: ShieldCheck, text: "The server — not the phone — confirms attendance" },
];

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  // Only redirect users who actually hold a staff profile. A signed-in student
  // would otherwise bounce between /sign-in and /dashboard forever.
  const staff = await getStaffProfile();
  if (staff) redirect("/dashboard");

  const demo = process.env.NEXT_PUBLIC_CLASSCHECK_DEMO === "true";

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-ink-950 px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.5) 0, transparent 30%), radial-gradient(circle at 80% 75%, rgba(46,91,255,0.8) 0, transparent 42%)",
          }}
        />
        <div className="relative">
          <Link href="/" className="inline-flex items-center gap-2 text-white/80 hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="text-sm">Back to ClassCheck</span>
          </Link>
          <div className="mt-14 max-w-lg">
            <p className="eyebrow !text-white/50">Lecturer portal</p>
            <h1 className="mt-3 text-balance text-[42px] font-semibold leading-[1.08] tracking-[-0.035em]">
              Attendance you can trust, in the time it takes to scan.
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-7 text-white/65">
              Open a session, display the QR code, and watch confirmed check-ins arrive.
              No paper sheets, no shared spreadsheets, no guessing.
            </p>
          </div>
        </div>

        <ul className="relative mt-12 space-y-4">
          {facts.map((fact) => (
            <li key={fact.text} className="flex items-start gap-3 text-sm text-white/75">
              <fact.icon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-white/50" aria-hidden="true" />
              {fact.text}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="lg:hidden">
            <Link href="/" aria-label="ClassCheck home">
              <Brand />
            </Link>
          </div>

          <div className="mt-8 lg:mt-0">
            <p className="eyebrow">Welcome back</p>
            <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.03em] text-ink-950">
              Sign in to your portal
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Use the university email linked to your lecturer account.
            </p>
          </div>

          <div className="mt-8">
            <SignInForm next={params.next ?? "/dashboard"} />
          </div>

          {demo && (
            <aside className="mt-8 rounded-xl border border-line bg-mist/60 p-4 text-[13px] leading-6 text-slate-600">
              <p className="font-semibold text-ink-900">Local demo accounts</p>
              <p className="mt-1 font-mono text-[12px]">lecturer@classcheck.demo · ClassCheck#2026</p>
              <p className="font-mono text-[12px]">admin@classcheck.demo · ClassCheck#2026</p>
              <p className="mt-1.5 text-slate-500">
                Fictitious data only. Remove demo accounts before deploying.
              </p>
            </aside>
          )}
        </div>
      </section>
    </main>
  );
}
