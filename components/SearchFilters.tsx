// Two settings for the search: the shortest time to change trains, and what to do with night trains.
// The change time is sent to Transitous, so it needs a new search. The night-train setting only
// hides or shows connections we already have, so it works straight away.

import type { NightFilter } from "@/lib/nightTrain";
import { MAX_MIN_CHANGE } from "@/lib/trip";
import { inputClass } from "./StopsEditor";

const fieldLabel = "mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400";

const NIGHT_LABELS: Record<NightFilter, string> = {
  include: "Include",
  exclude: "Leave out",
  only: "Only night trains",
};

interface Props {
  minChange: number;
  night: NightFilter;
  onMinChangeChange: (minutes: number) => void;
  onNightChange: (filter: NightFilter) => void;
}

export default function SearchFilters({ minChange, night, onMinChangeChange, onNightChange }: Props) {
  return (
    <div className="flex flex-wrap gap-3">
      <label className="block w-44">
        <span className={fieldLabel}>Shortest change (min)</span>
        <input
          type="number"
          min={0}
          max={MAX_MIN_CHANGE}
          step={5}
          value={minChange}
          onChange={(e) => {
            const value = Math.round(Number(e.target.value));
            if (Number.isFinite(value)) onMinChangeChange(Math.min(Math.max(value, 0), MAX_MIN_CHANGE));
          }}
          className={inputClass}
        />
        <span className="mt-1 block text-xs text-zinc-500">0 = the timetable&apos;s own change times</span>
      </label>
      <label className="block w-44">
        <span className={fieldLabel}>Night trains</span>
        <select
          value={night}
          onChange={(e) => onNightChange(e.target.value as NightFilter)}
          className={inputClass}
        >
          {(Object.keys(NIGHT_LABELS) as NightFilter[]).map((filter) => (
            <option key={filter} value={filter}>
              {NIGHT_LABELS[filter]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
