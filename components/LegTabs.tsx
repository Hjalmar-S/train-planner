// One button per part of the trip (split where the user stays), with the chosen connection's times. Click a leg to see its connections.

import type { Connection } from "@/lib/transitous/types";
import { formatDate, formatTime } from "@/lib/time";
import type { LegResult } from "./TripPlanner";

interface Props {
  results: LegResult[];
  /** The chosen connection for each leg (undefined while searching or after an error). */
  chosen: (Connection | undefined)[];
  activeIndex: number;
  onChoose: (index: number) => void;
}

function summary(result: LegResult, connection: Connection | undefined): string {
  if (result.status === "waiting") return "Waiting for the part before";
  if (result.status === "loading") return "Searching…";
  if (result.status === "error") return "Search failed";
  if (!connection) return "No connections";
  const { departure, arrival } = connection;
  return `${formatDate(departure.time, departure.tz)} · ${formatTime(departure.time, departure.tz)}–${formatTime(arrival.time, arrival.tz)}`;
}

export default function LegTabs({ results, chosen, activeIndex, onChoose }: Props) {
  return (
    <nav aria-label="Legs of the trip">
      <ol className="flex flex-col gap-1">
        {results.map((result, i) => {
          const connection = chosen[i];
          const previous = chosen[i - 1];
          // The chosen train leaves before the one on the leg before arrives.
          const tooEarly = connection && previous && Date.parse(connection.departure.time) < Date.parse(previous.arrival.time);
          const active = i === activeIndex;
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => onChoose(i)}
                aria-current={active ? "step" : undefined}
                className={`flex w-full flex-wrap items-baseline gap-x-3 rounded-lg border px-3 py-2 text-left text-sm ${
                  active
                    ? "border-accent-line bg-zinc-50 ring-1 ring-accent-line dark:bg-zinc-900"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                }`}
              >
                <span className="font-medium">
                  {i + 1}. {result.from.name} → {result.to.name}
                </span>
                {result.via.length > 0 && (
                  <span className="text-zinc-500">via {result.via.map((s) => s.name).join(", ")}</span>
                )}
                <span className="tabular-nums text-zinc-600 dark:text-zinc-400">{summary(result, connection)}</span>
                {tooEarly && (
                  <span className="w-full text-xs text-amber-700 dark:text-amber-400">
                    Leaves before you arrive from the leg before. Choose another train.
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
