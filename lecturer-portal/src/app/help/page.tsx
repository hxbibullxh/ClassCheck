import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, MapPin, QrCode, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/ui";

export const metadata: Metadata = {
  title: "Help",
  description: "How to check in as a student, and how lecturers run a session in ClassCheck.",
};

const studentSteps = [
  {
    title: "Scan the code your lecturer is showing",
    body: "Use the ClassCheck app's scanner, or open your phone camera and point it at the QR code. The code changes every five minutes — if it has expired, ask for the current one.",
  },
  {
    title: "Enter your roster identity",
    body: "Type the username and registration number your lecturer has for you. If they do not match an active enrolment, check for typos, then ask your lecturer to confirm the roster.",
  },
  {
    title: "Allow one location check",
    body: "Tap “Verify location and mark attendance”. Your browser or phone asks for location permission once. Keep the page open until you see the receipt code.",
  },
];

const lecturerSteps = [
  {
    title: "Create and open a session",
    body: "Sign in to the portal, choose an assigned course and classroom, set the time window and geofence, then create the session. “Open now” issues the first QR code immediately.",
  },
  {
    title: "Display the code",
    body: "Keep the live session page visible to the class. The countdown shows when the code expires. Refresh it whenever you need — the old code stops working at once.",
  },
  {
    title: "Watch the register and export",
    body: "Checked-in students appear in the register within 15 seconds, with status, time, distance and accuracy. Export the CSV for your records when class ends.",
  },
];

const faqs = [
  {
    question: "The QR code expired before I could finish.",
    answer:
      "Scan the new code your lecturer is displaying. You will need to re-enter your details unless the page is still open.",
  },
  {
    question: "I am in the classroom but the check-in says I am outside the area.",
    answer:
      "GPS accuracy indoors can be poor. Move near a window and try again. If it still fails, ask your lecturer to review the register — the server rejects readings that are too imprecise or too far from the room.",
  },
  {
    question: "I already checked in but did not see a receipt.",
    answer:
      "If the register shows you as present, the record exists — check with your lecturer. Submitting again will be rejected as a duplicate.",
  },
  {
    question: "Does ClassCheck track me in the background?",
    answer:
      "No. Location is read once, only when you tap verify. There is no background location permission, and raw coordinates are not stored in the attendance table.",
  },
];

export default function HelpPage() {
  return (
    <main className="min-h-dvh bg-paper">
      <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="ClassCheck home">
            <Brand />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-ink-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Home
          </Link>
        </div>

        <header className="mt-9">
          <p className="eyebrow">Help</p>
          <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.035em] text-ink-950">
            Check in without the queue.
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-600">
            ClassCheck is designed for a lecturer at the front of a room and a student with
            one hand on a phone. These are the common flows and fixes.
          </p>
        </header>

        <section id="students" className="mt-8" aria-labelledby="students-heading">
          <h2 id="students-heading" className="text-[20px] font-semibold tracking-[-0.02em] text-ink-950">
            For students
          </h2>
          <ol className="mt-3 space-y-3">
            {studentSteps.map((step, index) => (
              <li key={step.title} className="card flex gap-3.5 p-4 sm:p-5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-950 text-[13px] font-semibold text-white">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-[14px] font-semibold text-ink-950">{step.title}</h3>
                  <p className="mt-1 text-[13px] leading-6 text-slate-600">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="lecturers" className="mt-9" aria-labelledby="lecturers-heading">
          <h2 id="lecturers-heading" className="text-[20px] font-semibold tracking-[-0.02em] text-ink-950">
            For lecturers
          </h2>
          <div className="mt-3 space-y-3">
            {lecturerSteps.map((step) => (
              <article key={step.title} className="card p-4 sm:p-5">
                <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink-950">
                  <QrCode className="h-4 w-4 text-accent-600" aria-hidden="true" />
                  {step.title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-6 text-slate-600">{step.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-9" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="text-[20px] font-semibold tracking-[-0.02em] text-ink-950">
            Common questions
          </h2>
          <div className="mt-3 space-y-2.5">
            {faqs.map((faq) => (
              <details key={faq.question} className="card group px-4 py-3.5 sm:px-5">
                <summary className="cursor-pointer list-none text-[14px] font-semibold text-ink-950 marker:hidden">
                  <span className="flex items-center justify-between gap-3">
                    {faq.question}
                    <span
                      aria-hidden="true"
                      className="text-lg font-normal leading-none text-slate-400 transition group-open:rotate-45"
                    >
                      +
                    </span>
                  </span>
                </summary>
                <p className="mt-2 border-t border-line pt-2.5 text-[13px] leading-6 text-slate-600">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        <div className="mt-9 flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-success-50 text-success-700">
              <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[14px] font-semibold text-ink-950">Privacy in one line</p>
              <p className="mt-0.5 text-[12px] leading-5 text-slate-500">
                One location check per check-in. No background tracking, no stored raw
                coordinates.
              </p>
            </div>
          </div>
          <Link
            href="/privacy"
            className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-accent-600 hover:text-accent-700"
          >
            Read the notice
          </Link>
        </div>

        <div className="mt-6 flex items-start gap-2 rounded-xl px-1 text-[11px] leading-5 text-slate-400">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          The web check-in requires a secure browser (HTTPS, or localhost during
          development). The Android app works with the camera scanner or a manual link.
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Server-confirmed attendance only — no screen claims success on its own.
        </p>
      </div>
    </main>
  );
}
