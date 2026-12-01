import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  Clock3,
  MapPin,
  QrCode,
  ScanLine,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Brand, ButtonLink } from "@/components/ui";

export const metadata: Metadata = {
  title: "ClassCheck — university attendance, verified",
  description:
    "A short-lived QR code, one foreground location check and a server-side decision. ClassCheck makes class attendance quick to take and hard to fake.",
};

const steps = [
  {
    icon: QrCode,
    title: "The lecturer opens a session",
    body: "A five-minute QR code is issued for the course and classroom. Refreshing it revokes the previous code instantly.",
  },
  {
    icon: ScanLine,
    title: "Students scan and confirm",
    body: "Students scan with the ClassCheck app or the phone camera, then confirm their roster identity once.",
  },
  {
    icon: BadgeCheck,
    title: "The server records attendance",
    body: "The server checks the code, the enrolment, the freshness and accuracy of one location reading, and the distance to the room.",
  },
];

const guarantees = [
  {
    icon: Clock3,
    title: "Codes that do not travel",
    body: "Every QR token expires in five minutes, is bound to one session and is stored only as a hash.",
  },
  {
    icon: MapPin,
    title: "One location check",
    body: "Location is read only when a student taps verify. No background tracking, no location history, no raw coordinates stored.",
  },
  {
    icon: ShieldCheck,
    title: "The server decides",
    body: "Phones and browsers display the decision — they cannot write attendance. Duplicate check-ins are rejected by the database.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Brand />
        <nav className="flex items-center gap-1.5" aria-label="Main">
          <Link
            href="/privacy"
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-mist hover:text-ink-900 sm:inline-flex"
          >
            Privacy
          </Link>
          <Link
            href="/help"
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-mist hover:text-ink-900 sm:inline-flex"
          >
            Help
          </Link>
          <ButtonLink href="/sign-in" variant="secondary" className="min-h-10 px-3.5">
            Lecturer sign in
          </ButtonLink>
        </nav>
      </header>

      <main>
        <section className="mx-auto w-full max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-14">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <p className="eyebrow">University attendance, verified</p>
              <h1 className="mt-3 max-w-xl text-balance text-[40px] font-semibold leading-[1.05] tracking-[-0.04em] text-ink-950 sm:text-[54px]">
                Attendance in the time it takes to scan.
              </h1>
              <p className="mt-5 max-w-lg text-[15px] leading-7 text-slate-600 sm:text-base">
                ClassCheck replaces the paper sheet and the shared spreadsheet with a
                short-lived QR code and a single, server-verified location check. Lecturers
                see the register update live. Students keep a receipt.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <ButtonLink
                  href="/sign-in"
                  className="sm:min-w-[190px]"
                  icon={<Users className="h-4 w-4" aria-hidden="true" />}
                >
                  Open lecturer portal
                </ButtonLink>
                <ButtonLink
                  href="/help#students"
                  variant="secondary"
                  icon={<ScanLine className="h-4 w-4" aria-hidden="true" />}
                >
                  How students check in
                </ButtonLink>
              </div>

              <p className="mt-5 text-[12px] leading-5 text-slate-500">
                For students: scan the QR code your lecturer is displaying — it opens this
                same site, or the ClassCheck Android app.
              </p>
            </div>

            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -inset-6 rounded-[36px] bg-gradient-to-br from-accent-100 via-paper to-mist"
              />
              <div className="card relative overflow-hidden p-5 sm:p-6">
                <div className="flex items-center justify-between border-b border-line pb-3.5">
                  <div>
                    <p className="eyebrow">Live session</p>
                    <p className="mt-1 text-[15px] font-semibold text-ink-950">CSC 305 · Databases</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-success-600/20 bg-success-50 px-2.5 py-0.5 text-xs font-semibold text-success-700">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
                    Open
                  </span>
                </div>

                <div className="mx-auto mt-5 grid w-full max-w-[210px] grid-cols-5 gap-1.5" aria-hidden="true">
                  {Array.from({ length: 25 }).map((_, index) => {
                    const filled = [0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24, 7, 12, 17].includes(index);
                    return (
                      <span
                        key={index}
                        className={`aspect-square rounded-[3px] ${filled ? "bg-ink-900" : "bg-mist"}`}
                      />
                    );
                  })}
                </div>

                <div className="mt-5 text-center">
                  <p className="text-[12px] font-medium text-slate-500">Code expires in</p>
                  <p className="mt-0.5 text-[30px] font-semibold tabular-nums tracking-[-0.03em] text-ink-950">
                    04:38
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-mist/70 px-3 py-2.5">
                    <p className="text-[11px] font-medium text-slate-500">Checked in</p>
                    <p className="mt-0.5 text-lg font-semibold tabular-nums text-ink-950">
                      38<span className="text-[12px] font-medium text-slate-400"> / 42</span>
                    </p>
                  </div>
                  <div className="rounded-xl bg-mist/70 px-3 py-2.5">
                    <p className="text-[11px] font-medium text-slate-500">Classroom</p>
                    <p className="mt-0.5 truncate text-[13px] font-semibold text-ink-950">
                      Lecture Hall B
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-white" aria-labelledby="how-heading">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
            <h2 id="how-heading" className="text-[24px] font-semibold tracking-[-0.03em] text-ink-950">
              Three steps, one record.
            </h2>
            <div className="mt-7 grid gap-4 md:grid-cols-3">
              {steps.map((step, index) => (
                <article key={step.title} className="rounded-2xl border border-line bg-paper/60 p-5">
                  <div className="flex items-center justify-between">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink-950 text-white">
                      <step.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-[12px] font-semibold text-slate-400">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold text-ink-950">{step.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-6 text-slate-600">{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="trust-heading">
          <h2 id="trust-heading" className="text-[24px] font-semibold tracking-[-0.03em] text-ink-950">
            Built for the classroom, not surveillance.
          </h2>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {guarantees.map((item) => (
              <div key={item.title} className="card p-5">
                <item.icon className="h-5 w-5 text-accent-600" aria-hidden="true" />
                <h3 className="mt-3 text-[15px] font-semibold text-ink-950">{item.title}</h3>
                <p className="mt-1.5 text-[13px] leading-6 text-slate-600">{item.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-[12px] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Brand compact />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link href="/privacy" className="hover:text-ink-900">
              Privacy notice
            </Link>
            <Link href="/help" className="hover:text-ink-900">
              Help
            </Link>
            <span>Prototype build · fictitious demo data only</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
