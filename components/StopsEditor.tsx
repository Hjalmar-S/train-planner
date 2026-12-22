"use client";

// The list of stops in a trip: start → stops on the way → destination.
// The start has a date and a time, which is either when to leave or the latest arrival ("Arrive by"). A stop on the way is passed through by default;
// tick "Stay here" to stay some nights and choose when to leave again.
// Stops can be added, removed and moved up or down.

import type { Station } from "@/lib/transitous/types";
import { DEFAULT_TIME, MAX_NIGHTS, MAX_STOPS, type Stay, type TripStop } from "@/lib/trip";
import StationSearch from "./StationSearch";
import NumberInput from "./NumberInput";

export interface StopEntry extends TripStop {
  /** Stays the same when the stop is moved, so React keeps the right search field. */
  key: number;
}

export const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-zinc-700";

const smallButton =
  "rounded-md px-2 py-1 text-sm text-zinc-600 hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent dark:text-zinc-400 dark:hover:bg-zinc-800";

const fieldLabel = "mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400";

interface Props {
  stops: StopEntry[];
  /** Departure from the start, or (with arriveBy) the latest arrival at the destination. */
  date: string;
  time: string;
  arriveBy: boolean;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  onArriveByChange: (arriveBy: boolean) => void;
  onStationChange: (index: number, station: Station | null) => void;
  onStayChange: (index: number, stay: Stay | null) => void;
  onAddStop: () => void;
  onRemoveStop: (index: number) => void;
  onMoveStop: (index: number, direction: -1 | 1) => void;
}

function stopLabel(index: number, count: number): string {
  if (index === 0) return "From";
  if (index === count - 1) return "To";
  return `Stop ${index}`;
}

function TimeInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block w-36">
      <span className={fieldLabel}>{label}</span>
      <input type="time" required value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
    </label>
  );
}

/** "Stay here" for a stop on the way, with nights and departure time when ticked. */
function StayFields({ name, stay, onChange }: { name: string; stay: Stay | null; onChange: (s: Stay | null) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={stay !== null}
          onChange={(e) => onChange(e.target.checked ? { nights: 1, time: DEFAULT_TIME } : null)}
          className="h-4 w-4"
        />
        Stay in {name}
        {stay === null && <span className="text-xs text-zinc-500">(otherwise the trip just passes through)</span>}
      </label>
      {stay && (
        <div className="flex items-end gap-3 pl-6">
          <label className="block w-24">
            <span className={fieldLabel}>Nights</span>
            <NumberInput
              min={0}
              max={MAX_NIGHTS}
              value={stay.nights}
              onChange={(nights) => onChange({ ...stay, nights })}
              className={inputClass}
            />
          </label>
          <TimeInput label="Then depart after" value={stay.time} onChange={(time) => onChange({ ...stay, time })} />
        </div>
      )}
    </div>
  );
}

export default function StopsEditor({
  stops,
  date,
  time,
  arriveBy,
  onDateChange,
  onTimeChange,
  onArriveByChange,
  onStationChange,
  onStayChange,
  onAddStop,
  onRemoveStop,
  onMoveStop,
}: Props) {
  const count = stops.length;

  return (
    <ol className="flex flex-col">
      {stops.map((stop, i) => {
        const isFirst = i === 0;
        const isLast = i === count - 1;
        const isStay = !isFirst && !isLast && stop.stay !== null;
        return (
          <li key={stop.key} className="flex gap-3">
            {/* The line down the left side, with a dot for each stop (filled where the trip starts, stays or ends). */}
            <div className="flex w-3 flex-col items-center pt-9" aria-hidden>
              <span
                className={`h-3 w-3 shrink-0 rounded-full border-2 border-zinc-700 dark:border-zinc-300 ${
                  isFirst || isLast || isStay ? "bg-zinc-700 dark:bg-zinc-300" : "bg-white dark:bg-zinc-950"
                }`}
              />
              {!isLast && <span className="w-0.5 flex-1 bg-zinc-300 dark:bg-zinc-700" />}
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-3 pb-4">
              <div className="flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <StationSearch
                    label={stopLabel(i, count)}
                    placeholder={isFirst ? "e.g. Stockholm" : isLast ? "e.g. Berlin" : "e.g. Copenhagen"}
                    value={stop.station}
                    onChange={(station) => onStationChange(i, station)}
                  />
                </div>
                <div className="flex shrink-0 pt-7">
                  <button
                    type="button"
                    className={smallButton}
                    onClick={() => onMoveStop(i, -1)}
                    disabled={isFirst}
                    aria-label={`Move ${stop.station?.name ?? "stop"} up`}
                    title="Move up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className={smallButton}
                    onClick={() => onMoveStop(i, 1)}
                    disabled={isLast}
                    aria-label={`Move ${stop.station?.name ?? "stop"} down`}
                    title="Move down"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className={smallButton}
                    onClick={() => onRemoveStop(i)}
                    disabled={count <= 2}
                    aria-label={`Remove ${stop.station?.name ?? "stop"}`}
                    title="Remove"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {isFirst && (
                <div className="flex flex-wrap gap-3">
                  <label className="block w-40">
                    <span className={fieldLabel}>Date</span>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => onDateChange(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block w-36">
                    <span className={fieldLabel}>When</span>
                    <select
                      value={arriveBy ? "arrive" : "depart"}
                      onChange={(e) => onArriveByChange(e.target.value === "arrive")}
                      className={inputClass}
                    >
                      <option value="depart">Depart after</option>
                      <option value="arrive">Arrive by</option>
                    </select>
                  </label>
                  <TimeInput label="Time" value={time} onChange={onTimeChange} />
                  {arriveBy && (
                    <p className="w-full text-xs text-zinc-500">
                      The latest arrival at your destination, in its local time.
                    </p>
                  )}
                </div>
              )}

              {!isFirst && !isLast && (
                <StayFields
                  name={stop.station?.name ?? "this stop"}
                  stay={stop.stay}
                  onChange={(stay) => onStayChange(i, stay)}
                />
              )}
            </div>
          </li>
        );
      })}
      <li className="pl-6">
        <button
          type="button"
          onClick={onAddStop}
          disabled={count >= MAX_STOPS}
          className="rounded-lg border border-dashed border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
        >
          + Add a stop
        </button>
        {count >= MAX_STOPS && <span className="ml-2 text-xs text-zinc-500">At most {MAX_STOPS} stops.</span>}
      </li>
    </ol>
  );
}
