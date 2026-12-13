// A horizontal bar for one connection: coloured blocks for the trains, grey gaps for the changes.
// Each block's width is in proportion to how long it takes, so long waits stand out.

import type { Connection } from "@/lib/transitous/types";
import { legColor } from "@/lib/legColors";
import { formatDuration } from "@/lib/time";

/** Seconds between two ISO times. */
function secondsBetween(a: string, b: string): number {
  return (Date.parse(b) - Date.parse(a)) / 1000;
}

export default function Timeline({ connection }: { connection: Connection }) {
  const { legs } = connection;
  const start = connection.departure.time;
  const total = secondsBetween(start, connection.arrival.time);
  if (legs.length === 0 || total <= 0) return null;

  /** Position of a time on the bar, in percent from the left. */
  const at = (time: string) => (secondsBetween(start, time) / total) * 100;

  return (
    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700" aria-hidden>
      {legs.map((leg, i) => {
        const left = at(leg.from.time);
        const width = at(leg.to.time) - left;
        return (
          <div
            key={i}
            className="absolute inset-y-0 rounded-full"
            style={{ left: `${left}%`, width: `max(${width}%, 4px)`, backgroundColor: legColor(i) }}
            title={`${leg.name}: ${leg.from.name} → ${leg.to.name}, ${formatDuration(secondsBetween(leg.from.time, leg.to.time))}`}
          />
        );
      })}
    </div>
  );
}
