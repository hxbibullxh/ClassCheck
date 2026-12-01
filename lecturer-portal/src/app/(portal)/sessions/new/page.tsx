import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookOpen, CalendarX2 } from "lucide-react";
import { Card, EmptyState } from "@/components/ui";
import { CreateSessionForm } from "@/components/create-session-form";
import { requireStaffPage } from "@/lib/supabase/server";
import { toDateTimeLocal } from "@/lib/format";

export const metadata: Metadata = { title: "New session" };

type CourseOption = { id: string; course_code: string; title: string };
type ClassroomOption = {
  id: string;
  name: string;
  building: string | null;
  default_radius_m: number;
  max_accuracy_m: number;
};

export default async function NewSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string }>;
}) {
  const params = await searchParams;
  const { supabase } = await requireStaffPage();

  const [coursesResult, classroomsResult] = await Promise.all([
    supabase
      .from("courses")
      .select("id,course_code,title")
      .eq("is_active", true)
      .order("course_code", { ascending: true }),
    supabase
      .from("classrooms")
      .select("id,name,building,default_radius_m,max_accuracy_m")
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  const courses = (coursesResult.data ?? []) as CourseOption[];
  const classrooms = (classroomsResult.data ?? []) as ClassroomOption[];

  const start = new Date();
  start.setSeconds(0, 0);
  start.setMinutes(Math.ceil(start.getMinutes() / 5) * 5);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  const defaultCourseId =
    courses.find((course) => course.id === params.course)?.id ?? courses[0]?.id ?? "";

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 transition hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to dashboard
      </Link>

      <div className="mt-5">
        <p className="eyebrow">Create session</p>
        <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.03em] text-ink-950">
          Set up today&apos;s attendance
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
          Choose the course and classroom, then create a draft or open the session
          immediately. The QR code is issued when the session opens.
        </p>
      </div>

      <Card className="mt-7 p-5 sm:p-7">
        {courses.length === 0 ? (
          <EmptyState
            title="No course is assigned to you"
            body="An administrator must assign a course to your lecturer profile before you can create a class session."
            action={
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-600 hover:text-accent-700"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Return to dashboard
              </Link>
            }
          />
        ) : classrooms.length === 0 ? (
          <EmptyState
            title="No classrooms configured"
            body="Ask an administrator to add an active classroom with its location and accuracy threshold."
          />
        ) : (
          <CreateSessionForm
            courses={courses}
            classrooms={classrooms}
            defaultCourseId={defaultCourseId}
            defaultStartsAt={toDateTimeLocal(start)}
            defaultEndsAt={toDateTimeLocal(end)}
          />
        )}
      </Card>

      <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-line bg-white/60 px-4 py-3 text-[12px] leading-5 text-slate-500">
        <CalendarX2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Sessions cannot be reopened after closing. If class runs longer than expected,
        create a new session for the remaining time.
      </div>
    </div>
  );
}
