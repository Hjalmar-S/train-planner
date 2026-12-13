import TripForm from "@/components/TripForm";

export default function Home() {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-12">
        <h1 className="text-3xl font-semibold tracking-tight">Train Planner</h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400">
          Plan train journeys across Europe with multiple stops.
        </p>
        <TripForm />
        <p className="text-xs text-zinc-500">
          Timetables may be incomplete. Always check with the operator before you book.
        </p>
      </main>
      <footer className="border-t border-zinc-200 px-4 py-4 text-sm text-zinc-500 dark:border-zinc-800">
        <div className="mx-auto max-w-6xl">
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
