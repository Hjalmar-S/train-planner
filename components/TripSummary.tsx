// The trip in short, shown instead of the form after a search, so the results get more room.
// "Edit trip" opens the form again.

import { formatDate } from "@/lib/time";
import type { NightFilter } from "@/lib/nightTrain";
import type { StationChangeTimes } from "@/lib/stationChangeTimes";
import type { TripStop } from "@/lib/trip";

interface Props {
  stops: TripStop[];
  date: string;
  time: string;
  arriveBy: boolean;
  minChange: number;
  night: NightFilter;
  stationChanges: StationChangeTimes;
  onEdit: () => void;
}

/** "Köpenhamn H (2 nights)" for a stop where the user stays, otherwise just the name. */
function stopText({ station, stay }: TripStop): string {
  const name = station?.name ?? "";
  if (!stay) return name;
  return `${name} (${stay.nights} ${stay.nights === 1 ? "night" : "nights"})`;
}

/** The settings that differ from the default. They can hide connections, so they should be visible here. */
function settingsText(minChange: number, night: NightFilter, stationChanges: StationChangeTimes): string {
  const parts: string[] = [];
  if (minChange > 0) parts.push(`changes of at least ${minChange} min`);
  for (const [station, minutes] of Object.entries(stationChanges)) parts.push(`at least ${minutes} min at ${station}`);
  if (night === "only") parts.push("only night trains");
  if (night === "exclude") parts.push("no night trains");
  return parts.join(", ");
}

export default function TripSummary({
  stops,
  date,
  time,
  arriveBy,
  minChange,
  night,
  stationChanges,
  onEdit,
}: Props) {
  const settings = settingsText(minChange, night, stationChanges);
  return (
    <section
      aria-label="Your trip"
      className="flex items-center gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="min-w-0 flex-1">
        {/* Each stop is its own block, so a new line starts between stops and not inside a name. */}
        <p className="flex flex-wrap gap-x-1.5 font-semibold">
          {stops.map((stop, i) => (
            <span key={i}>
              {stopText(stop)}
              {/* "\u00a0" is a space that doesn't break, so the arrow stays with the name. */}
              {i < stops.length - 1 && "\u00a0→"}
            </span>
          ))}
        </p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {formatDate(`${date}T12:00:00Z`, "UTC")}, {arriveBy ? "arrive by" : "depart after"} {time}
        </p>
        {settings && <p className="text-sm text-zinc-600 dark:text-zinc-400">Settings: {settings}</p>}
      </div>
      <button
        type="button"
        // The Search button disappears with the form, so the keyboard focus moves here.
        autoFocus
        onClick={onEdit}
        className="shrink-0 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-base font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:bg-zinc-800"
      >
        Edit trip
      </button>
    </section>
  );
}
