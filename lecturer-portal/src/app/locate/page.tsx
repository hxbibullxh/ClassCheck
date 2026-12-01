import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/ui";
import { LocatePanel } from "@/components/locate-panel";

export const metadata: Metadata = {
  title: "Check this device's location",
  robots: { index: false, follow: false },
};

export default function LocatePage() {
  return (
    <main className="min-h-dvh bg-paper px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-lg">
        <Link href="/" aria-label="ClassCheck home" className="inline-block">
          <Brand />
        </Link>
        <div className="mt-6">
          <LocatePanel />
        </div>
        <p className="mt-8 text-center text-[11px] leading-5 text-slate-400">
          ClassCheck checks your location once, only when you submit attendance. It never
          tracks you in the background.
        </p>
      </div>
    </main>
  );
}
