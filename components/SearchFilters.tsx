// Two settings for the search: the shortest time to change trains, and what to do with night trains.
// The change time is sent to Transitous, so it needs a new search. The night-train setting only
// hides or shows connections we already have, so it works straight away.

import type { NightFilter } from "@/lib/nightTrain";
import { MIN_CHANGE_OPTIONS } from "@/lib/trip";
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
        <span className={fieldLabel}>Shortest change</span>
        <select
          value={minChange}
          onChange={(e) => onMinChangeChange(Number(e.target.value))}
          className={inputClass}
        >
          {MIN_CHANGE_OPTIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes === 0 ? "Timetable default" : `${minutes} min`}
            </option>
          ))}
        </select>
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
