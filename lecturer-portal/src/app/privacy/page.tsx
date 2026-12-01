import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/ui";

export const metadata: Metadata = {
  title: "Privacy notice",
  description:
    "What ClassCheck collects during a class check-in, why location is used, and what is never stored.",
};

const sections = [
  {
    id: "what-we-collect",
    heading: "What we collect during a check-in",
    body: [
      "The class session you are checking in to, and the time the server records your attendance.",
      "The username and registration number you enter, used only to match you to the class roster.",
      "One foreground location reading, which the server converts into an approximate distance from the configured classroom and an accuracy figure. Your raw coordinates are not written to the attendance record.",
    ],
  },
  {
    id: "location",
    heading: "Why location is needed and when it is read",
    body: [
      "Location confirms that the check-in came from inside or near the timetabled classroom. It is read once, only after you tap the button that says it will verify your location.",
      "ClassCheck does not request background location permission and does not poll your position. On Android, check-in uses a single high-accuracy foreground fix.",
      "If you deny location permission, the check-in cannot be completed. You can ask your lecturer to review your attendance manually.",
    ],
  },
  {
    id: "what-we-never-do",
    heading: "What we never do",
    body: [
      "No background tracking and no continuous location history.",
      "No raw latitude or longitude in logs, analytics, crash reports or durable attendance rows.",
      "No sharing of classroom coordinates with students. Students see only the course, session and their own receipt.",
    ],
  },
  {
    id: "who-can-see",
    heading: "Who can see your attendance",
    body: [
      "You receive your own receipt and, in the Android app, a local history of your own confirmed receipts.",
      "The lecturer who owns the course — and administrators — can see the session register for the classes they manage. Records are scoped by database access rules as well as by the application.",
      "Other students cannot see your attendance.",
    ],
  },
  {
    id: "retention",
    heading: "Retention and deletion",
    body: [
      "This is a prototype. Before any live university use, the institution must publish a retention period and deletion process for attendance records, audit logs and any local receipts.",
      "You can clear locally cached receipts in the Android app at any time. That does not delete the official attendance record held by the university.",
    ],
  },
  {
    id: "contact",
    heading: "Questions or corrections",
    body: [
      "Contact the lecturer for the course, or the university administrator responsible for ClassCheck. Include the session, course code and receipt code if you are asking about a specific check-in.",
    ],
  },
];

export default function PrivacyPage() {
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
          <p className="eyebrow">Privacy</p>
          <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.035em] text-ink-950">
            Your location, used once and only for attendance.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">
            This notice explains what ClassCheck collects when you check in to a class. It
            applies to the Android app and the web check-in fallback.
          </p>
        </header>

        <div className="mt-8 space-y-4">
          {sections.map((section) => (
            <section key={section.id} id={section.id} className="card p-5 sm:p-6">
              <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
                {section.heading}
              </h2>
              <ul className="mt-3 space-y-2.5">
                {section.body.map((paragraph) => (
                  <li
                    key={paragraph}
                    className="flex gap-2.5 text-[13px] leading-6 text-slate-600"
                  >
                    <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                    <span>{paragraph}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <p className="mt-8 text-center text-[11px] leading-5 text-slate-400">
          Prototype notice · Last updated 19 November 2026 · Not legal advice. Review with
          your institution before live use.
        </p>
      </div>
    </main>
  );
}
