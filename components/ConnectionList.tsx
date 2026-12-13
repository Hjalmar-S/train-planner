// List of suggested connections for one leg. Click a row to see each train.

import type { Connection, ConnectionLeg, ConnectionStop } from "@/lib/transitous/types";
import { daysLater, formatDate, formatDuration, formatTime } from "@/lib/time";

function Time({ stop, relativeTo }: { stop: ConnectionStop; relativeTo?: ConnectionStop }) {
  const extraDays = relativeTo ? daysLater(relativeTo, stop) : 0;
  return (
    <span className="tabular-nums">
      {formatTime(stop.time, stop.tz)}
      {extraDays > 0 && (
        <sup className="ml-0.5 text-xs text-amber-700 dark:text-amber-400" title={formatDate(stop.time, stop.tz)}>
          +{extraDays}
        </sup>
      )}
    </span>
  );
}

function minutesBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 60_000);
}

function LegRow({ leg, start }: { leg: ConnectionLeg; start: ConnectionStop }) {
  return (
    <li className="flex gap-3 py-2">
      <div className="w-14 shrink-0 text-sm">
        <div><Time stop={leg.from} relativeTo={start} /></div>
        <div className="text-zinc-500"><Time stop={leg.to} relativeTo={start} /></div>
      </div>
      <div className="min-w-0 text-sm">
        <div>
          {leg.from.name}
          {leg.from.track && <span className="text-zinc-500"> · track {leg.from.track}</span>}
        </div>
        <div className="text-xs text-zinc-500">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">{leg.name}</span>
          {leg.longName && ` ${leg.longName}`}
          {leg.headsign && ` towards ${leg.headsign}`}
          {leg.operator && ` · ${leg.operator}`}
        </div>
        <div className="text-zinc-500">
          {leg.to.name}
          {leg.to.track && <span> · track {leg.to.track}</span>}
        </div>
      </div>
    </li>
  );
}

function ConnectionCard({ connection }: { connection: Connection }) {
  const { departure, arrival, legs } = connection;
  return (
    <details className="group rounded-xl border border-zinc-200 dark:border-zinc-800">
      <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-4 gap-y-1 p-4 hover:bg-zinc-50 dark:hover:bg-zinc-900">
        <span className="text-lg font-semibold">
          <Time stop={departure} /> – <Time stop={arrival} relativeTo={departure} />
        </span>
        <span className="text-sm text-zinc-600 dark:text-zinc-400">{formatDuration(connection.duration)}</span>
        <span className="text-sm text-zinc-600 dark:text-zinc-400">
          {connection.transfers === 0
            ? "Direct"
            : `${connection.transfers} change${connection.transfers > 1 ? "s" : ""}`}
        </span>
        <span className="w-full truncate text-sm text-zinc-500 sm:w-auto sm:flex-1 sm:text-right">
          {legs.map((leg) => leg.name).join(" → ")}
        </span>
      </summary>
      <ol className="border-t border-zinc-200 px-4 py-2 dark:border-zinc-800">
        {legs.map((leg, i) => (
          <div key={i}>
            {i > 0 && (
              <p className="py-1 pl-[4.25rem] text-xs text-amber-700 dark:text-amber-400">
                Change · {minutesBetween(legs[i - 1].to.time, leg.from.time)} min
              </p>
            )}
            <LegRow leg={leg} start={departure} />
          </div>
        ))}
      </ol>
    </details>
  );
}

interface Props {
  connections: Connection[];
  /** Fetches later connections. Missing when there are no more to fetch. */
  onLoadLater?: () => void;
  loadingLater?: boolean;
  laterError?: string;
}

export default function ConnectionList({ connections, onLoadLater, loadingLater, laterError }: Props) {
  if (connections.length === 0) {
    return (
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        No train connections found for this time. Try another date or time.
      </p>
    );
  }
  const first = connections[0].departure;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm text-zinc-600 dark:text-zinc-400">
        {connections.length} connections · {formatDate(first.time, first.tz)}
      </h2>
      {connections.map((connection, i) => (
        <ConnectionCard key={i} connection={connection} />
      ))}
      {laterError && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {laterError}
        </p>
      )}
      {onLoadLater && (
        <button
          type="button"
          onClick={onLoadLater}
          disabled={loadingLater}
          className="self-center rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          {loadingLater ? "Loading…" : "Later trains"}
        </button>
      )}
    </section>
  );
}
