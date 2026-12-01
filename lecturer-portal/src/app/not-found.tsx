import Link from "next/link";
import { Compass } from "lucide-react";
import { Brand } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-4 py-10">
      <div className="w-full max-w-md text-center">
        <div className="flex justify-center">
          <Brand />
        </div>
        <span className="mx-auto mt-8 grid h-12 w-12 place-items-center rounded-full bg-mist text-slate-500">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-[26px] font-semibold tracking-[-0.03em] text-ink-950">
          That page is not here
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          The link may be out of date, or the session may belong to another lecturer.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ink-900 px-4 text-sm font-semibold text-white transition hover:bg-ink-800"
          >
            Go to dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink-900 transition hover:bg-mist"
          >
            ClassCheck home
          </Link>
        </div>
      </div>
    </main>
  );
}
