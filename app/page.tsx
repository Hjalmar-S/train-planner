import { Suspense } from "react";
import TripPlanner from "@/components/TripPlanner";
import { tripFromSearchParams } from "@/lib/trip";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Reads a shared trip from the URL (if there is one) and starts the planner with it. */
async function PlannerFromUrl({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    for (const v of Array.isArray(value) ? value : [value ?? ""]) params.append(key, v);
  }
  return <TripPlanner initialTrip={tripFromSearchParams(params)} />;
}

export default function Home({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="bg-accent text-white">
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-baseline gap-x-4 px-4 py-3 lg:px-6">
          <h1 className="text-xl font-semibold tracking-tight">Train Planner</h1>
          <p className="text-sm">Plan train journeys across Europe with multiple stops.</p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col gap-4 px-4 py-5 lg:px-6">
        {/* The URL is only known when someone opens the page, so this part waits for it. */}
        <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900" />}>
          <PlannerFromUrl searchParams={searchParams} />
        </Suspense>
        <p className="text-xs text-zinc-500">
          Timetables may be incomplete. Always check with the operator before you book.
        </p>
      </main>
      <footer className="border-t border-zinc-200 px-4 py-4 lg:px-6 text-sm text-zinc-500 dark:border-zinc-800">
        <div className="mx-auto max-w-[90rem]">
          Timetable data via{" "}
          <a className="underline" href="https://transitous.org/sources/">
            Transitous and its sources
          </a>
          . Map data ©{" "}
          <a className="underline" href="https://www.openstreetmap.org/copyright">
            OpenStreetMap contributors
          </a>
          .
        </div>
      </footer>
    </div>
  );
}
