// The user's own shortest change time at certain stations, e.g. "Hamburg Hbf: at least 30 min".
// Stations are added from a change in the results ("Need more time here?"); here they can be
// changed or removed. Connections with a shorter change at such a station are hidden straight away.

import { MAX_MIN_CHANGE } from "@/lib/trip";
import type { StationChangeTimes } from "@/lib/stationChangeTimes";

interface Props {
  rules: StationChangeTimes;
  /** null removes the station's own time. */
  onChange: (station: string, minutes: number | null) => void;
}

export default function StationChangeTimesEditor({ rules, onChange }: Props) {
  const stations = Object.keys(rules);
  if (stations.length === 0) return null;
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
        Your own change times (connections with a shorter change there are hidden)
      </legend>
      {stations.map((station) => (
        <div key={station} className="flex items-center gap-2 text-sm">
          <span className="min-w-0 flex-1 truncate">{station}</span>
          <span className="text-zinc-500">at least</span>
          <input
            type="number"
            min={0}
            max={MAX_MIN_CHANGE}
            step={5}
            value={rules[station]}
            aria-label={`Shortest change at ${station}, minutes`}
            onChange={(e) => {
              const value = Math.round(Number(e.target.value));
              if (Number.isFinite(value)) onChange(station, Math.min(Math.max(value, 0), MAX_MIN_CHANGE));
            }}
            className="w-20 rounded-lg border border-zinc-300 bg-white px-2 py-1 text-base dark:border-zinc-700 dark:bg-zinc-900"
          />
          <span className="text-zinc-500">min</span>
          <button
            type="button"
            onClick={() => onChange(station, null)}
            aria-label={`Remove own change time at ${station}`}
            className="rounded-md px-2 py-1 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            ✕
          </button>
        </div>
      ))}
    </fieldset>
  );
}
