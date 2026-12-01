import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { VenueForm } from "@/components/venue-form";
import { requireStaffPage } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set hall location" };

type ClassroomOption = {
  id: string;
  name: string;
  building: string | null;
  latitude: number;
  longitude: number;
  default_radius_m: number;
  max_accuracy_m: number;
};

export default async function VenuePage() {
  const { supabase } = await requireStaffPage();

  const { data } = await supabase
    .from("classrooms")
    .select("id,name,building,latitude,longitude,default_radius_m,max_accuracy_m")
    .eq("is_active", true)
    .order("name", { ascending: true });

  const classrooms = (data ?? []) as ClassroomOption[];

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <p className="eyebrow">Venue</p>
      <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.03em] text-ink-950">
        Anchor the lecture hall
      </h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
        Open this page on the phone that is hosting the laptop&apos;s network — it sits on the
        same spot as the laptop. One location reading pins the hall, and student check-ins
        measure their distance against it.
      </p>

      <Card className="mt-7 p-5 sm:p-7">
        {classrooms.length === 0 ? (
          <p className="text-sm leading-6 text-slate-500">
            No classrooms are configured yet. Ask an administrator to add an active classroom.
          </p>
        ) : (
          <VenueForm classrooms={classrooms} />
        )}
      </Card>

      <p className="mt-5 px-4 py-3 text-[12px] leading-5 text-slate-500">
        The reading is used once to update the hall&apos;s pin and is recorded in the audit
        log with its accuracy. It is never stored as a student location.
      </p>
    </div>
  );
}
