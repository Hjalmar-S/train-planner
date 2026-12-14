"use client";

// The list of stops in a trip: start → stops on the way → destination.
// Each leg has its own departure date and time; each stop on the way has a number of nights.
// Stops can be added, removed and moved up or down.

import type { Station } from "@/lib/transitous/types";
import type { LegTime } from "@/lib/trip";
import { MAX_STOPS } from "@/lib/trip";
import StationSearch from "./StationSearch";

export interface StopEntry {
  /** Stays the same when the stop is moved, so React keeps the right search field. */
  key: number;
  station: Station | null;
}

export const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-zinc-700";

const smallButton =
  "rounded-md px-2 py-1 text-sm text-zinc-600 hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent dark:text-zinc-400 dark:hover:bg-zinc-800";

const MAX_NIGHTS = 60;

interface Props {
  stops: StopEntry[];
  /** `legs[i]` is when the leg from stop i leaves. Always one fewer than the stops. */
  legs: LegTime[];
  /** For each stop on the way: nights there (from arrival, or from the leg's date before a search). */
  nights: (number | undefined)[];
  onStationChange: (index: number, station: Station | null) => void;
  onLegChange: (index: number, change: Partial<LegTime>) => void;
  onNightsChange: (stopIndex: number, nights: number) => void;
  onAddStop: () => void;
  onRemoveStop: (index: number) => void;
  onMoveStop: (index: number, direction: -1 | 1) => void;
}

function stopLabel(index: number, count: number): string {
  if (index === 0) return "From";
  if (index === count - 1) return "To";
  return `Stop ${index}`;
}

function LegFields({ leg, onChange }: { leg: LegTime; onChange: (change: Partial<LegTime>) => void }) {
  return (
    <div className="flex gap-3">
      <label className="block w-40">
        <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">Date</span>
        <input
          type="date"
          required
          value={leg.date}
          onChange={(e) => onChange({ date: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="block w-28">
        <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">Depart after</span>
        <input
          type="time"
          required
          value={leg.time}
          onChange={(e) => onChange({ time: e.target.value })}
          className={inputClass}
        />
      </label>
    </div>
  );
}

export default function StopsEditor({
  stops,
  legs,
  nights,
  onStationChange,
  onLegChange,
  onNightsChange,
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
        return (
          <li key={stop.key} className="flex gap-3">
            {/* The line down the left side, with a dot for each stop. */}
            <div className="flex w-3 flex-col items-center pt-9" aria-hidden>
              <span
                className={`h-3 w-3 shrink-0 rounded-full border-2 border-zinc-700 dark:border-zinc-300 ${
                  isFirst || isLast ? "bg-zinc-700 dark:bg-zinc-300" : "bg-white dark:bg-zinc-950"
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

              {!isFirst && !isLast && (
                <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                  <input
                    type="number"
                    min={0}
                    max={MAX_NIGHTS}
                    value={nights[i] ?? 0}
                    onChange={(e) => {
                      const value = Math.round(Number(e.target.value));
                      if (Number.isFinite(value)) onNightsChange(i, Math.min(Math.max(value, 0), MAX_NIGHTS));
                    }}
                    className="w-16 rounded-lg border border-zinc-300 bg-white px-2 py-1 text-base dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  nights in {stop.station?.name ?? "this stop"}
                </label>
              )}

              {!isLast && <LegFields leg={legs[i]} onChange={(change) => onLegChange(i, change)} />}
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
