import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCheck,
  MapPin,
  Plus,
  Users,
} from "lucide-react";
import { ButtonLink, Card, EmptyState, StatusPill } from "@/components/ui";
import { requireStaffPage } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

type CourseRow = {
  id: string;
  course_code: string;
  title: string;
  is_active: boolean;
  course_enrollments: { count: number }[] | null;
};

type SessionRow = {
  id: string;
  status: "draft" | "open" | "closed";
  starts_at: string;
  ends_at: string;
  courses: { course_code: string; title: string };
  classrooms: { name: string };
  attendance: { count: number }[] | null;
};

export default async function DashboardPage() {
  const { supabase, profile } = await requireStaffPage();

  const [coursesResult, sessionsResult] = await Promise.all([
    supabase
      .from("courses")
      .select("id,course_code,title,is_active,course_enrollments(count)")
      .order("course_code", { ascending: true }),
    supabase
      .from("class_sessions")
      .select(
        "id,status,starts_at,ends_at,courses!inner(course_code,title),classrooms!inner(name),attendance(count)",
      )
      .order("starts_at", { ascending: false })
      .limit(8),
  ]);

  const courses = (coursesResult.data ?? []) as CourseRow[];
  // PostgREST returns to-one embeds as objects; the untyped client widens them to arrays.
  const sessions = (sessionsResult.data ?? []) as unknown as SessionRow[];

  const enrolmentCount = courses.reduce(
    (sum, course) => sum + (course.course_enrollments?.[0]?.count ?? 0),
    0,
  );
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const sessionsThisWeek = sessions.filter(
    (session) => new Date(session.starts_at).getTime() >= weekStart.getTime(),
  ).length;
  const checkIns = sessions.reduce(
    (sum, session) => sum + (session.attendance?.[0]?.count ?? 0),
    0,
  );

  const firstName = profile.display_name.split(" ")[0] ?? profile.display_name;
  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <div className="animate-fade-up">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">{today}</p>
          <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.035em] text-ink-950 sm:text-[38px]">
            Good to see you, {firstName}.
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
            Open a session when class starts. The QR code stays valid for five minutes
            and can be refreshed at any time.
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <ButtonLink
            href="/venue"
            variant="secondary"
            icon={<MapPin className="h-4 w-4" aria-hidden="true" />}
          >
            Set hall location
          </ButtonLink>
          <ButtonLink
            href="/sessions/new"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Start a session
          </ButtonLink>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Assigned courses", value: courses.length, Icon: BookOpen },
          { label: "Active enrolments", value: enrolmentCount, Icon: Users },
          { label: "Sessions this week", value: sessionsThisWeek, Icon: CalendarDays },
          { label: "Recent check-ins", value: checkIns, Icon: CheckCheck },
        ].map((stat) => (
          <div key={stat.label} className="card px-4 py-4 sm:px-5">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-medium text-slate-500">{stat.label}</p>
              <stat.Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <p className="mt-2 text-[26px] font-semibold tabular-nums tracking-[-0.03em] text-ink-950">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <section aria-labelledby="courses-heading">
          <div className="flex items-center justify-between">
            <h2 id="courses-heading" className="text-[17px] font-semibold tracking-[-0.02em] text-ink-950">
              Your courses
            </h2>
            <Link
              href="/sessions/new"
              className="text-[13px] font-semibold text-accent-600 hover:text-accent-700"
            >
              New session
            </Link>
          </div>

          <div className="mt-3 space-y-3">
            {courses.length === 0 ? (
              <Card>
                <EmptyState
                  title="No courses assigned yet"
                  body="An administrator needs to link a course to your lecturer profile before you can start a session."
                />
              </Card>
            ) : (
              courses.map((course) => (
                <Card key={course.id} className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[12px] font-semibold uppercase tracking-wide text-accent-600">
                        {course.course_code}
                      </p>
                      <p className="mt-1 truncate text-[15px] font-semibold text-ink-950">
                        {course.title}
                      </p>
                      <p className="mt-1 text-[12px] text-slate-500">
                        {course.course_enrollments?.[0]?.count ?? 0} active enrolment
                        {(course.course_enrollments?.[0]?.count ?? 0) === 1 ? "" : "s"}
                        {!course.is_active && " · archived"}
                      </p>
                    </div>
                    <Link
                      href={`/sessions/new?course=${course.id}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-800 transition hover:border-slate-300 hover:bg-mist"
                      aria-label={`Start a session for ${course.course_code}`}
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </Card>
              ))
            )}
          </div>
        </section>

        <section aria-labelledby="recent-heading">
          <div className="flex items-center justify-between">
            <h2 id="recent-heading" className="text-[17px] font-semibold tracking-[-0.02em] text-ink-950">
              Recent sessions
            </h2>
            <span className="text-[12px] text-slate-400">Latest 8</span>
          </div>

          <Card className="mt-3 overflow-hidden">
            {sessions.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No sessions yet"
                  body="Your sessions will appear here once you open your first class."
                  action={
                    <ButtonLink href="/sessions/new" variant="secondary" className="min-h-9 px-3 text-[13px]">
                      Create a session
                    </ButtonLink>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {sessions.map((session) => {
                  const count = session.attendance?.[0]?.count ?? 0;
                  return (
                    <li key={session.id}>
                      <Link
                        href={`/sessions/${session.id}`}
                        className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-mist/60"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mist text-ink-700">
                          <CalendarClock className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-[13px] font-semibold text-ink-950">
                              {session.courses.course_code}
                            </span>
                            <StatusPill status={session.status} />
                          </span>
                          <span className="mt-0.5 block truncate text-[12px] text-slate-500">
                            {formatDateTime(session.starts_at)} · {session.classrooms.name}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-sm font-semibold tabular-nums text-ink-900">
                            {count}
                          </span>
                          <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                            in
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </section>
      </div>

      <p className="mt-10 text-center text-[11px] text-slate-400">
        ClassCheck does not track location in the background. Attendance is recorded only
        after the server verifies the code, the roster and one foreground location fix.
      </p>
    </div>
  );
}
