// A horizontal bar for one connection: coloured blocks with the train names, striped gaps for the changes.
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
    <div className="relative h-7 w-full overflow-hidden rounded-md bg-[repeating-linear-gradient(135deg,var(--color-zinc-200)_0_4px,var(--color-zinc-100)_4px_8px)] dark:bg-[repeating-linear-gradient(135deg,var(--color-zinc-700)_0_4px,var(--color-zinc-800)_4px_8px)]" aria-hidden>
      {legs.map((leg, i) => {
        const left = at(leg.from.time);
        const width = at(leg.to.time) - left;
        return (
          <div
            key={i}
            className="absolute inset-y-0 flex flex-wrap overflow-hidden rounded-sm text-xs font-medium text-white"
            style={{ left: `${left}%`, width: `max(${width}%, 4px)`, backgroundColor: legColor(i, leg.night) }}
            title={`${leg.name}: ${leg.from.name} → ${leg.to.name}, ${formatDuration(secondsBetween(leg.from.time, leg.to.time))}`}
          >
            {/* A name that doesn't fit wraps to a second line, which is outside the block and so not visible.
                (The empty first item is what makes it wrap instead of being cut off.) */}
            <span className="h-full w-px" />
            <span className="h-full whitespace-nowrap px-1.5 leading-7">{leg.name}</span>
          </div>
        );
      })}
    </div>
  );
}
