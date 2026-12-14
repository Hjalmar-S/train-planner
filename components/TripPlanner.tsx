"use client";

// The trip planner: a list of stops, one search per leg, the results for each leg and a map.
// Searching only starts when the user clicks "Search" (each leg may cost a call to Transitous).
// The stops and dates are kept in the page's URL, so the trip can be shared and reloaded.

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Connection, ConnectionsPage, Station } from "@/lib/transitous/types";
import { localDate, localToUtc, todayIn } from "@/lib/time";
import { addDays, daysBetween, DEFAULT_TIME, MAX_STOPS, tripToSearchParams, type LegTime, type Trip } from "@/lib/trip";
import StopsEditor, { type StopEntry } from "./StopsEditor";
import LegTabs from "./LegTabs";
import ConnectionList from "./ConnectionList";

// Leaflet reads `window` when it is imported, so the map is only loaded in the browser.
const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-zinc-100 dark:bg-zinc-900" />,
});

/** The search result for one leg. */
export interface LegResult {
  from: Station;
  to: Station;
  status: "loading" | "done" | "error";
  errorMessage?: string;
  connections: Connection[];
  /** The connection shown on the map and chosen for the trip. */
  selectedIndex: number;
  /** Whether the chosen connection's details are open in the list. */
  expanded: boolean;
  // For "Later trains": the search we did, and where Transitous said the next page starts.
  search: URLSearchParams;
  laterCursor?: string;
  loadingMore: boolean;
  moreError: string;
}

/** Ask our own /api/plan. Throws an Error with a readable message if it fails. */
async function fetchConnections(params: URLSearchParams): Promise<ConnectionsPage> {
  const res = await fetch(`/api/plan?${params}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Search failed.");
  return data;
}

/** Tomorrow's date never needs to update while the page is open, so there is nothing to subscribe to. */
function noSubscription() {
  return () => {};
}

let nextKey = 0;
function newStop(station: Station | null): StopEntry {
  return { key: nextKey++, station };
}

/** Fill in missing dates: the first leg leaves tomorrow, each later leg one day after the one before. */
function withDates(legs: LegTime[], tomorrow: string): LegTime[] {
  const result: LegTime[] = [];
  legs.forEach((leg, i) => {
    const date = leg.date || (i === 0 ? tomorrow : addDays(result[i - 1].date, 1));
    result.push({ ...leg, date });
  });
  return result;
}

/** The chosen connection of a leg, if the leg was searched with the stops it has now. */
function chosenConnection(result: LegResult | undefined, from: Station | null, to: Station | null) {
  if (!result || result.status !== "done" || result.from.id !== from?.id || result.to.id !== to?.id) return undefined;
  return result.connections[result.selectedIndex];
}

export default function TripPlanner({ initialTrip }: { initialTrip: Trip | null }) {
  const [stops, setStops] = useState<StopEntry[]>(() =>
    (initialTrip?.stops ?? [null, null]).map((station) => newStop(station)),
  );
  // Dates may be empty until "tomorrow" is known; `legs` below always has them.
  const [legDrafts, setLegDrafts] = useState<LegTime[]>(
    () => initialTrip?.legs ?? [{ date: "", time: DEFAULT_TIME }],
  );
  // "Tomorrow" is read in the browser, not when the page is built on the server.
  const tomorrow = useSyncExternalStore(noSubscription, () => todayIn(undefined, 1), () => "");
  const legs = tomorrow ? withDates(legDrafts, tomorrow) : legDrafts;

  const [results, setResults] = useState<LegResult[]>([]);
  const [activeLeg, setActiveLeg] = useState(0);
  const searching = results.some((r) => r.status === "loading");

  // Keep the trip in the URL (without reloading the page), so it can be shared or bookmarked.
  const anyStation = stops.some((s) => s.station !== null);
  const urlQuery = tripToSearchParams({ stops: stops.map((s) => s.station), legs }).toString();
  useEffect(() => {
    if (!tomorrow) return; // dates are not filled in yet
    // An empty trip gets a clean address without "?…".
    window.history.replaceState(null, "", anyStation ? `?${urlQuery}` : window.location.pathname);
  }, [urlQuery, tomorrow, anyStation]);

  /** Arrival date at each stop: from the chosen connection if there is one, otherwise the leg's date. */
  function arrivalDate(stopIndex: number): string {
    const legIndex = stopIndex - 1;
    const connection = chosenConnection(results[legIndex], stops[legIndex].station, stops[stopIndex].station);
    return connection ? localDate(connection.arrival.time, connection.arrival.tz) : legs[legIndex].date;
  }
  const nights = stops.map((_, i) =>
    i === 0 || i === stops.length - 1 ? undefined : Math.max(0, daysBetween(arrivalDate(i), legs[i].date)),
  );

  // ---------- editing the trip ----------

  function setStation(index: number, station: Station | null) {
    setStops((current) => current.map((s, i) => (i === index ? { ...s, station } : s)));
  }

  /** Change one leg. A new date moves all later legs by as many days, so the nights stay the same. */
  function changeLeg(index: number, change: Partial<LegTime>) {
    const shift = change.date && legs[index].date ? daysBetween(legs[index].date, change.date) : 0;
    setLegDrafts(
      legs.map((leg, i) => {
        if (i === index) return { ...leg, ...change };
        if (i > index && shift !== 0) return { ...leg, date: addDays(leg.date, shift) };
        return leg;
      }),
    );
  }

  function changeNights(stopIndex: number, count: number) {
    changeLeg(stopIndex, { date: addDays(arrivalDate(stopIndex), count) });
  }

  /** Add an empty stop just before the destination, with one night there. */
  function addStop() {
    if (stops.length >= MAX_STOPS) return;
    const at = stops.length - 1;
    setStops([...stops.slice(0, at), newStop(null), ...stops.slice(at)]);
    const before = legs[at - 1];
    // The new leg leaves the new stop one day later; the legs after it move one day too.
    setLegDrafts([
      ...legs.slice(0, at),
      { date: addDays(before.date, 1), time: DEFAULT_TIME },
      ...legs.slice(at).map((leg) => ({ ...leg, date: addDays(leg.date, 1) })),
    ]);
  }

  function removeStop(index: number) {
    if (stops.length <= 2) return;
    setStops(stops.filter((_, i) => i !== index));
    // The two legs around the stop become one; it keeps the time of the leg that arrived there.
    const legToRemove = index === stops.length - 1 ? index - 1 : index;
    setLegDrafts(legs.filter((_, i) => i !== legToRemove));
  }

  function moveStop(index: number, direction: -1 | 1) {
    const other = index + direction;
    if (other < 0 || other >= stops.length) return;
    const next = [...stops];
    [next[index], next[other]] = [next[other], next[index]];
    setStops(next);
  }

  // ---------- searching ----------

  const allChosen = stops.every((s) => s.station !== null);
  const sameTwice = stops.some((s, i) => i > 0 && s.station && s.station.id === stops[i - 1].station?.id);
  const canSearch = allChosen && !sameTwice && legs.every((l) => l.date && l.time) && !searching;

  function updateResult(index: number, change: Partial<LegResult>) {
    setResults((current) => current.map((r, i) => (i === index ? { ...r, ...change } : r)));
  }

  /** Search every leg once. The answers are cached, so legs that did not change cost no new call. */
  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (!canSearch) return;

    const started: LegResult[] = legs.map((leg, i) => {
      const from = stops[i].station!;
      const to = stops[i + 1].station!;
      const departure = localToUtc(leg.date, leg.time, from.tz);
      return {
        from,
        to,
        status: "loading",
        connections: [],
        selectedIndex: 0,
        expanded: true,
        search: new URLSearchParams({ from: from.id, to: to.id, time: departure.toISOString() }),
        loadingMore: false,
        moreError: "",
      };
    });
    setResults(started);
    setActiveLeg((current) => Math.min(current, started.length - 1));

    await Promise.all(
      started.map(async (result, i) => {
        try {
          const page = await fetchConnections(result.search);
          updateResult(i, { status: "done", connections: page.connections, laterCursor: page.laterCursor });
        } catch (error) {
          updateResult(i, {
            status: "error",
            errorMessage: error instanceof Error ? error.message : "Search failed.",
          });
        }
      }),
    );
  }

  /** Fetch the next, later connections for one leg and add them to the end of its list. */
  async function loadLater(index: number) {
    const result = results[index];
    if (!result?.laterCursor) return;
    const params = new URLSearchParams(result.search);
    params.set("cursor", result.laterCursor);

    updateResult(index, { loadingMore: true, moreError: "" });
    try {
      const page = await fetchConnections(params);
      setResults((current) =>
        current.map((r, i) =>
          i === index
            ? { ...r, connections: [...r.connections, ...page.connections], laterCursor: page.laterCursor, loadingMore: false }
            : r,
        ),
      );
    } catch (error) {
      updateResult(index, {
        loadingMore: false,
        moreError: error instanceof Error ? error.message : "Search failed.",
      });
    }
  }

  /** Clicking the open connection closes it; clicking another one chooses and opens that one instead. */
  function selectConnection(legIndex: number, index: number) {
    const result = results[legIndex];
    if (index === result.selectedIndex) {
      updateResult(legIndex, { expanded: !result.expanded });
    } else {
      updateResult(legIndex, { selectedIndex: index, expanded: true });
    }
  }

  const active = results[activeLeg];
  const chosen = results.map((r) => (r.status === "done" ? r.connections[r.selectedIndex] : undefined));

  return (
    // Desktop: form and results on the left, map on the right (it stays in view while scrolling).
    // Phone: form, then map, then results.
    <div className="grid items-start gap-4 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
      <form
        onSubmit={search}
        className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
      >
        <StopsEditor
          stops={stops}
          legs={legs}
          nights={nights}
          onStationChange={setStation}
          onLegChange={changeLeg}
          onNightsChange={changeNights}
          onAddStop={addStop}
          onRemoveStop={removeStop}
          onMoveStop={moveStop}
        />
        {sameTwice && (
          <p className="text-sm text-amber-700 dark:text-amber-400">Two stops in a row are the same station.</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-zinc-500">
            Times are local time at each station. Each leg is searched separately.
          </p>
          <button
            type="submit"
            disabled={!canSearch}
            className="rounded-lg bg-zinc-900 px-5 py-2 text-base font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 sm:ml-auto"
          >
            {searching ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      <div className="isolate h-64 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100vh-2rem)]">
        <RouteMap connections={chosen} activeIndex={activeLeg} />
      </div>

      <div className="flex flex-col gap-4 lg:col-start-1">
        {results.length > 1 && (
          <LegTabs results={results} chosen={chosen} activeIndex={activeLeg} onChoose={setActiveLeg} />
        )}
        {active?.status === "loading" && <p className="text-sm text-zinc-500">Searching…</p>}
        {active?.status === "error" && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {active.errorMessage}
          </p>
        )}
        {active?.status === "done" && (
          <ConnectionList
            key={activeLeg}
            connections={active.connections}
            selectedIndex={active.selectedIndex}
            expanded={active.expanded}
            onSelect={(i) => selectConnection(activeLeg, i)}
            onCollapse={() => updateResult(activeLeg, { expanded: false })}
            onLoadLater={active.laterCursor ? () => loadLater(activeLeg) : undefined}
            loadingLater={active.loadingMore}
            laterError={active.moreError}
          />
        )}
      </div>
    </div>
  );
}
