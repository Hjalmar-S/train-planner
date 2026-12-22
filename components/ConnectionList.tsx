// List of suggested connections for one leg. Click a connection to see each train and show it on the map.
// Click it again (or press Escape, or "Hide details") to fold the details away.
// Night trains get a label. The night-train setting and the user's own change times at stations can hide
// some connections, and the list can be sorted by departure, travel time or changes. At each change, "Need more time here?" adds an own change time for that station.

import type { Connection, ConnectionLeg, ConnectionStop } from "@/lib/transitous/types";
import { legColor, NIGHT_COLOR } from "@/lib/legColors";
import { daysLater, formatDate, formatDuration, formatTime } from "@/lib/time";
import { hasNightTrain, type NightFilter } from "@/lib/nightTrain";
import type { StationChangeTimes } from "@/lib/stationChangeTimes";
import { compareConnections, SORT_LABELS, type SortOrder } from "@/lib/sortConnections";
import Timeline from "./Timeline";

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

function NightBadge({ long }: { long?: boolean }) {
  return (
    <span className="rounded-full px-2 py-0.5 text-xs font-medium text-white" style={{ backgroundColor: NIGHT_COLOR }}>
      Night train{long && " · saves a hotel night"}
    </span>
  );
}

/** "25 min" or "1 h 10 min". */
function timeBetween(a: string, b: string): string {
  return formatDuration((Date.parse(b) - Date.parse(a)) / 1000);
}

function LegRow({ leg, start, color }: { leg: ConnectionLeg; start: ConnectionStop; color: string }) {
  return (
    <li className="flex gap-3 border-l-4 py-2 pl-3" style={{ borderColor: color }}>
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
          {leg.night && (
            <span className="mr-1">
              <NightBadge />
            </span>
          )}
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

/** "Change at Köpenhamn H (25 min) · Hamburg Hbf (1 h 10 min)" */
function ChangesLine({ legs }: { legs: ConnectionLeg[] }) {
  if (legs.length < 2) return null;
  const changes = legs.slice(1).map((leg, i) => `${leg.from.name} (${timeBetween(legs[i].to.time, leg.from.time)})`);
  return <p className="truncate text-xs text-zinc-500">Change at {changes.join(" · ")}</p>;
}

interface CardProps {
  connection: Connection;
  /** Shown on the map. */
  selected: boolean;
  /** Details (each train) are open. */
  expanded: boolean;
  onSelect: () => void;
  onCollapse: () => void;
  stationChanges: StationChangeTimes;
  onAddStationChange: (station: string) => void;
}

function ConnectionCard({
  connection,
  selected,
  expanded,
  onSelect,
  onCollapse,
  stationChanges,
  onAddStationChange,
}: CardProps) {
  const { departure, arrival, legs } = connection;
  return (
    <div
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) onCollapse();
      }}
      className={`rounded-xl border ${
        selected ? "border-accent-line ring-1 ring-accent-line" : "border-zinc-200 dark:border-zinc-800"
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-expanded={expanded}
        className="flex w-full flex-col gap-2 rounded-xl p-4 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
      >
        <span className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 sm:gap-x-4">
          <span className="text-xl font-semibold tracking-tight sm:text-2xl">
            <Time stop={departure} /> – <Time stop={arrival} relativeTo={departure} />
          </span>
          <span className="text-sm font-medium">{formatDuration(connection.duration)}</span>
          <span className="text-sm text-zinc-600 dark:text-zinc-400">
            {connection.transfers === 0
              ? "Direct"
              : `${connection.transfers} change${connection.transfers > 1 ? "s" : ""}`}
          </span>
          {hasNightTrain(connection) && (
            <span className="sm:ml-auto">
              <NightBadge long />
            </span>
          )}
          {/* The timeline shows the train names, but screen readers skip it. */}
          <span className="sr-only">{legs.map((leg) => leg.name).join(", ")}</span>
        </span>
        <Timeline connection={connection} />
        <ChangesLine legs={legs} />
      </button>
      {expanded && (
        <div className="border-t border-zinc-200 px-4 py-2 dark:border-zinc-800">
          <ol>
            {legs.map((leg, i) => (
              <div key={i}>
                {i > 0 && (
                  <p className="py-1 pl-[4.25rem] text-xs text-amber-700 dark:text-amber-400">
                    Change · {timeBetween(legs[i - 1].to.time, leg.from.time)}
                    {leg.from.name !== legs[i - 1].to.name && ` · go to ${leg.from.name}`}
                    {stationChanges[leg.from.name] === undefined ? (
                      <button
                        type="button"
                        onClick={() => onAddStationChange(leg.from.name)}
                        className="ml-2 text-zinc-600 underline hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                      >
                        Need more time here?
                      </button>
                    ) : (
                      <span className="ml-2 text-zinc-500">(your minimum here: {stationChanges[leg.from.name]} min)</span>
                    )}
                  </p>
                )}
                <LegRow leg={leg} start={departure} color={legColor(i, leg.night)} />
              </div>
            ))}
          </ol>
          <button
            type="button"
            onClick={onCollapse}
            className="mt-1 text-sm text-zinc-600 underline hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Hide details
          </button>
        </div>
      )}
    </div>
  );
}

interface Props {
  connections: Connection[];
  /** Position in the list of the connection shown on the map. */
  selectedIndex: number;
  /** Whether the selected connection's details are open. */
  expanded: boolean;
  /** Called with the clicked connection. Clicking the open one again closes it. */
  onSelect: (index: number) => void;
  onCollapse: () => void;
  /** Whether a connection passes the filters. Hidden ones are not listed. */
  isShown: (connection: Connection) => boolean;
  nightFilter: NightFilter;
  stationChanges: StationChangeTimes;
  onAddStationChange: (station: string) => void;
  sortOrder: SortOrder;
  onSortOrderChange: (order: SortOrder) => void;
  /** Fetches more connections. Missing when there are no more to fetch. */
  onLoadMore?: () => void;
  /** "later" after a normal search; "earlier" after an "Arrive by" search (the button is then above the list). */
  moreDirection: "later" | "earlier";
  loadingMore?: boolean;
  moreError?: string;
}

export default function ConnectionList({
  connections,
  selectedIndex,
  expanded,
  onSelect,
  onCollapse,
  isShown,
  nightFilter,
  stationChanges,
  onAddStationChange,
  sortOrder,
  onSortOrderChange,
  onLoadMore,
  moreDirection,
  loadingMore,
  moreError,
}: Props) {
  const moreLabel = moreDirection === "later" ? "Later trains" : "Earlier trains";
  const moreButton = onLoadMore && (
    <button
      type="button"
      onClick={onLoadMore}
      disabled={loadingMore}
      className="self-center rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
    >
      {loadingMore ? "Loading…" : moreLabel}
    </button>
  );
  const moreErrorLine = moreError && (
    <p role="alert" className="text-sm text-red-700 dark:text-red-300">
      {moreError}
    </p>
  );

  if (connections.length === 0) {
    return (
      <section className="flex flex-col gap-2">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          No train connections found for this time. Try another date or time.
        </p>
        {moreDirection === "earlier" && moreErrorLine}
        {moreDirection === "earlier" && moreButton}
      </section>
    );
  }
  const first = connections[0].departure;
  // Keep each connection's position in the full list, so choosing one still works when some are hidden.
  const shown = connections
    .map((connection, index) => ({ connection, index }))
    .filter((c) => isShown(c.connection))
    .sort((a, b) => compareConnections(sortOrder, a.connection, b.connection));
  const hidden = connections.length - shown.length;
  return (
    <section className="flex flex-col gap-2">
      {/* The heading may wrap onto two lines, but the menu always stays on the same row to the right. */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 text-sm text-zinc-600 dark:text-zinc-400">
          {shown.length} {shown.length === 1 ? "connection" : "connections"} · {formatDate(first.time, first.tz)}
          {hidden > 0 && (
            <span className="text-zinc-500">
              {" "}
              · {hidden} hidden by your settings
            </span>
          )}
        </h2>
        <label className="flex shrink-0 items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          Sort by
          <select
            value={sortOrder}
            onChange={(e) => onSortOrderChange(e.target.value as SortOrder)}
            className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            {(Object.keys(SORT_LABELS) as SortOrder[]).map((order) => (
              <option key={order} value={order}>
                {SORT_LABELS[order]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {moreDirection === "earlier" && moreErrorLine}
      {moreDirection === "earlier" && moreButton}
      {shown.length === 0 && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {nightFilter === "only"
            ? `None of these connections fits your settings. Try “${moreLabel}”, or search from the evening (e.g. 18:00) to find night trains.`
            : `None of these connections fits your settings. Try “${moreLabel}”, or change your settings.`}
        </p>
      )}
      {shown.map(({ connection, index }) => (
        <ConnectionCard
          key={index}
          connection={connection}
          selected={index === selectedIndex}
          expanded={expanded && index === selectedIndex}
          onSelect={() => onSelect(index)}
          onCollapse={onCollapse}
          stationChanges={stationChanges}
          onAddStationChange={onAddStationChange}
        />
      ))}
      {moreDirection === "later" && moreErrorLine}
      {moreDirection === "later" && moreButton}
    </section>
  );
}
