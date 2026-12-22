"use client";

// The trip planner: a list of stops, the results for each part of the trip, and a map.
// Stops on the way are passed through ("via") unless the user chooses to stay there.
// Each part between stays is searched on its own, one after the other, because the next part
// starts the day you leave after your nights there.
// The time can also mean "Arrive by" (the latest arrival at the destination), for trips without stays.
// Searching only starts when the user clicks "Search" (each part may cost a call to Transitous).
// The stops and dates are kept in the page's URL, so the trip can be shared and reloaded.

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Connection, ConnectionsPage, Station } from "@/lib/transitous/types";
import { localDate, localToUtc, todayIn } from "@/lib/time";
import { passesNightFilter, type NightFilter } from "@/lib/nightTrain";
import type { SortOrder } from "@/lib/sortConnections";
import {
  DEFAULT_STATION_CHANGE,
  MAX_STATION_CHANGE_TIMES,
  passesStationChangeTimes,
  type StationChangeTimes,
} from "@/lib/stationChangeTimes";
import {
  addDays,
  DEFAULT_TIME,
  MAX_STOPS,
  MAX_VIA_STOPS,
  segmentsOf,
  tripToSearchParams,
  type Stay,
  type Trip,
} from "@/lib/trip";
import {
  clearRecent,
  getRecentRaw,
  getRecentRawOnServer,
  parseRecent,
  recentToTrip,
  saveRecent,
  subscribeRecent,
  type RecentSearch,
} from "@/lib/recentSearches";
import TripSummary from "./TripSummary";
import StopsEditor, { type StopEntry } from "./StopsEditor";
import RecentSearches from "./RecentSearches";
import LegTabs from "./LegTabs";
import ConnectionList from "./ConnectionList";
import SearchFilters from "./SearchFilters";
import StationChangeTimesEditor from "./StationChangeTimesEditor";

// Leaflet reads `window` when it is imported, so the map is only loaded in the browser.
const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-zinc-100 dark:bg-zinc-900" />,
});

/** The search result for one part of the trip (from a start or stay, via some stops, to a stay or the end). */
export interface LegResult {
  from: Station;
  to: Station;
  via: Station[];
  /** "waiting" = can't be searched until the part before has a train. */
  status: "waiting" | "loading" | "done" | "error";
  errorMessage?: string;
  connections: Connection[];
  /** The connection shown on the map and chosen for the trip (position in `connections`). */
  selectedIndex: number;
  /** Whether the chosen connection's details are open in the list. */
  expanded: boolean;
  // For "Later trains" / "Earlier trains": the search we did, and where Transitous said the next page starts.
  search?: URLSearchParams;
  laterCursor?: string;
  earlierCursor?: string;
  loadingMore: boolean;
  moreError: string;
}

/**
 * The connection to show as chosen: the selected one, or (if the filters hide it)
 * the first one that is shown. -1 if none is shown.
 */
function shownIndex(result: LegResult, isShown: (c: Connection) => boolean): number {
  const selected = result.connections[result.selectedIndex];
  if (selected && isShown(selected)) return result.selectedIndex;
  return result.connections.findIndex(isShown);
}

/** The connection that arrives last (the best fit for "Arrive by"). */
function latestArrival(connections: Connection[]): number {
  let best = 0;
  connections.forEach((c, i) => {
    if (Date.parse(c.arrival.time) > Date.parse(connections[best].arrival.time)) best = i;
  });
  return best;
}

/** Ask our own /api/plan. Throws an Error with a readable message if it fails. */
/** Was this part searched with "Arrive by"? (The form may have changed since.) */
function arrivedBySearch(result: LegResult): boolean {
  return result.search?.get("arriveBy") === "1";
}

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
function newStop(station: Station | null = null, stay: Stay | null = null): StopEntry {
  return { key: nextKey++, station, stay };
}

export default function TripPlanner({ initialTrip }: { initialTrip: Trip | null }) {
  const [stops, setStops] = useState<StopEntry[]>(() =>
    initialTrip ? initialTrip.stops.map((s) => newStop(s.station, s.stay)) : [newStop(), newStop()],
  );
  const [chosenDate, setDate] = useState(initialTrip?.date ?? "");
  const [time, setTime] = useState(initialTrip?.time ?? DEFAULT_TIME);
  // false = the time is when to leave; true = the latest arrival at the destination.
  const [arriveBy, setArriveBy] = useState(initialTrip?.arriveBy ?? false);
  // Default date: tomorrow. "Tomorrow" is read in the browser, not when the page is built on the server.
  const tomorrow = useSyncExternalStore(noSubscription, () => todayIn(undefined, 1), () => "");
  const date = chosenDate || tomorrow;
  const [minChange, setMinChange] = useState(initialTrip?.minChange ?? 0);
  const [night, setNight] = useState<NightFilter>(initialTrip?.night ?? "include");
  const [stationChanges, setStationChanges] = useState<StationChangeTimes>(initialTrip?.stationChanges ?? {});
  // How the list of connections is ordered. Kept here so it stays the same when switching between parts.
  const [sortOrder, setSortOrder] = useState<SortOrder>("departure");
  // The filters that work on connections we already have (no new search needed).
  const isShown = (c: Connection) => passesNightFilter(c, night) && passesStationChangeTimes(c, stationChanges);

  function setStationChange(station: string, minutes: number | null) {
    setStationChanges((current) => {
      const next = { ...current };
      if (minutes === null) delete next[station];
      else if (station in next || Object.keys(next).length < MAX_STATION_CHANGE_TIMES) next[station] = minutes;
      return next;
    });
  }

  const [results, setResults] = useState<LegResult[]>([]);
  const [activeLeg, setActiveLeg] = useState(0);
  const searching = results.some((r) => r.status === "loading");
  // After a search the form is folded into a short summary, until the user clicks "Edit trip".
  const [formOpen, setFormOpen] = useState(true);
  // The trip as it was last searched, to know if the form has changed since.
  const [searchedTrip, setSearchedTrip] = useState("");
  // Leaves out the filters that work without a new search.
  const tripToSearch = tripToSearchParams({
    stops,
    date,
    time,
    arriveBy,
    minChange,
    night: "include",
    stationChanges: {},
  }).toString();
  // The form can be closed without searching again if the results still belong to the trip in it.
  const canClose = results.length > 0 && tripToSearch === searchedTrip;

  // Keep the trip in the URL (without reloading the page), so it can be shared or bookmarked.
  const anyStation = stops.some((s) => s.station !== null);
  const urlQuery = tripToSearchParams({ stops, date, time, arriveBy, minChange, night, stationChanges }).toString();
  useEffect(() => {
    if (!tomorrow) return; // the date is not known yet
    // An empty trip gets a clean address without "?…".
    window.history.replaceState(null, "", anyStation ? `?${urlQuery}` : window.location.pathname);
  }, [urlQuery, tomorrow, anyStation]);

  // ---------- editing the trip ----------

  function updateStop(index: number, change: Partial<StopEntry>) {
    setStops((current) => current.map((s, i) => (i === index ? { ...s, ...change } : s)));
  }

  /** Add an empty stop just before the destination. */
  function addStop() {
    if (stops.length >= MAX_STOPS) return;
    const at = stops.length - 1;
    setStops([...stops.slice(0, at), newStop(), ...stops.slice(at)]);
  }

  function removeStop(index: number) {
    if (stops.length <= 2) return;
    setStops(stops.filter((_, i) => i !== index));
  }

  function moveStop(index: number, direction: -1 | 1) {
    const other = index + direction;
    if (other < 0 || other >= stops.length) return;
    const next = [...stops];
    [next[index], next[other]] = [next[other], next[index]];
    setStops(next);
  }

  // ---------- searching ----------

  const segments = segmentsOf(stops);
  const allChosen = stops.every((s) => s.station !== null);
  const sameTwice = stops.some((s, i) => i > 0 && s.station && s.station.id === stops[i - 1].station?.id);
  const tooManyVia = segments.some((seg) => seg.via.length > MAX_VIA_STOPS);
  // "Arrive by" is only for trips searched in one go (no stays).
  const arriveWithStays = arriveBy && segments.length > 1;
  const canSearch =
    allChosen && !sameTwice && !tooManyVia && !arriveWithStays && date !== "" && time !== "" && !searching;

  function updateResult(index: number, change: Partial<LegResult>) {
    setResults((current) => current.map((r, i) => (i === index ? { ...r, ...change } : r)));
  }

  /**
   * Search each part of the trip, one after the other. A part after a stay leaves on the day you
   * arrive there (with the first suggested train) plus the nights, at the time chosen for that stay.
   * The answers are cached, so searching the same trip again costs no new calls.
   */
  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (!canSearch) return;

    const planned: LegResult[] = segments.map((seg) => ({
      from: stops[seg.from].station!,
      to: stops[seg.to].station!,
      via: seg.via.map((i) => stops[i].station!),
      status: "waiting",
      connections: [],
      selectedIndex: 0,
      expanded: true,
      loadingMore: false,
      moreError: "",
    }));
    setResults(planned);
    setSearchedTrip(tripToSearch);
    setFormOpen(false);
    setActiveLeg(0);
    saveRecent({ stops, date, time, arriveBy, minChange, night, stationChanges });

    let legDate = date;
    let legTime = time;
    for (let i = 0; i < planned.length; i++) {
      const { from, to, via } = planned[i];
      // The time is local at the start, or (for "Arrive by") local at the destination.
      const moment = localToUtc(legDate, legTime, arriveBy ? to.tz : from.tz);
      const params = new URLSearchParams({ from: from.id, to: to.id, time: moment.toISOString() });
      for (const station of via) params.append("via", station.id);
      if (minChange > 0) params.set("minChange", String(minChange));
      if (arriveBy) params.set("arriveBy", "1");

      updateResult(i, { status: "loading", search: params });
      let page: ConnectionsPage;
      try {
        page = await fetchConnections(params);
      } catch (error) {
        updateResult(i, { status: "error", errorMessage: error instanceof Error ? error.message : "Search failed." });
        return; // the parts after this one stay "waiting"
      }
      updateResult(i, {
        status: "done",
        connections: page.connections,
        laterCursor: page.laterCursor,
        earlierCursor: page.earlierCursor,
        // When arriving by a time, start with the train that lets you leave as late as possible.
        selectedIndex: arriveBy ? latestArrival(page.connections) : 0,
      });

      // The next part starts after the first train that the filters show.
      const first = page.connections.find(isShown);
      const stay = stops[segments[i].to].stay;
      if (!first || !stay) return; // no train found, or this was the last part
      legDate = addDays(localDate(first.arrival.time, first.arrival.tz), stay.nights);
      legTime = stay.time;
    }
  }

  /**
   * Fetch more connections for one part: later ones go to the end of its list,
   * earlier ones (for "Arrive by") to the start.
   */
  async function loadMore(index: number, direction: "later" | "earlier") {
    const result = results[index];
    const cursor = direction === "later" ? result?.laterCursor : result?.earlierCursor;
    if (!cursor || !result.search) return;
    const params = new URLSearchParams(result.search);
    params.set("cursor", cursor);

    updateResult(index, { loadingMore: true, moreError: "" });
    try {
      const page = await fetchConnections(params);
      setResults((current) =>
        current.map((r, i) => {
          if (i !== index) return r;
          if (direction === "later") {
            return { ...r, connections: [...r.connections, ...page.connections], laterCursor: page.laterCursor, loadingMore: false };
          }
          return {
            ...r,
            connections: [...page.connections, ...r.connections],
            earlierCursor: page.earlierCursor,
            // The chosen connection moves down the list by as many as were added before it.
            selectedIndex: r.selectedIndex + page.connections.length,
            loadingMore: false,
          };
        }),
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
    if (index === shownIndex(result, isShown)) {
      updateResult(legIndex, { selectedIndex: index, expanded: !result.expanded });
    } else {
      updateResult(legIndex, { selectedIndex: index, expanded: true });
    }
  }

  // ---------- clear and recent searches ----------

  /** Empty the trip and its results. The filters stay, since they are more like settings. */
  function clearTrip() {
    setStops([newStop(), newStop()]);
    setDate("");
    setTime(DEFAULT_TIME);
    setArriveBy(false);
    setFormOpen(true);
    setResults([]);
    setActiveLeg(0);
  }

  // The recent searches live in the browser (localStorage), so they are read there and not on the server.
  const recentRaw = useSyncExternalStore(subscribeRecent, getRecentRaw, getRecentRawOnServer);
  const recent = useMemo(() => parseRecent(recentRaw), [recentRaw]);

  /** Fill in the form with a recent trip. It is not searched until the user clicks "Search". */
  function openRecent(item: RecentSearch) {
    const trip = recentToTrip(item, todayIn());
    if (!trip) return;
    setStops(trip.stops.map((s) => newStop(s.station, s.stay)));
    setDate(trip.date);
    setTime(trip.time);
    setArriveBy(trip.arriveBy);
    setMinChange(trip.minChange);
    setNight(trip.night);
    setStationChanges(trip.stationChanges);
    setResults([]);
    setActiveLeg(0);
  }

  const active = results[activeLeg];
  const chosen = results.map((r) => (r.status === "done" ? r.connections[shownIndex(r, isShown)] : undefined));
  // The change time is part of the search, so changing it needs a new search.
  const searchedMinChange = Number(results[0]?.search?.get("minChange") ?? 0);
  const changeTimeOutdated = results.length > 0 && !searching && searchedMinChange !== minChange;
  const stations = stops.flatMap((s) => (s.station ? [s.station] : []));

  return (
    // Desktop: form and results on the left (at most 36rem), map on the rest to the right (it stays in view while scrolling).
    // Phone: form, then map, then results. grid-cols-1 keeps the column from growing wider than the screen.
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[36rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      {!formOpen && (
        <TripSummary
          stops={stops}
          date={date}
          time={time}
          arriveBy={arriveBy}
          minChange={minChange}
          night={night}
          stationChanges={stationChanges}
          onEdit={() => setFormOpen(true)}
        />
      )}
      {/* Only hidden, not removed, so the search fields keep their text. */}
      <form
        hidden={!formOpen}
        onSubmit={search}
        className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
      >
        <StopsEditor
          stops={stops}
          date={date}
          time={time}
          arriveBy={arriveBy}
          onDateChange={setDate}
          onTimeChange={setTime}
          onArriveByChange={setArriveBy}
          onStationChange={(i, station) => updateStop(i, { station })}
          onStayChange={(i, stay) => updateStop(i, { stay })}
          onAddStop={addStop}
          onRemoveStop={removeStop}
          onMoveStop={moveStop}
        />
        <SearchFilters minChange={minChange} night={night} onMinChangeChange={setMinChange} onNightChange={setNight} />
        <StationChangeTimesEditor rules={stationChanges} onChange={setStationChange} />
        {changeTimeOutdated && (
          <p className="text-sm text-amber-700 dark:text-amber-400">Search again to use the new change time.</p>
        )}
        {sameTwice && (
          <p className="text-sm text-amber-700 dark:text-amber-400">Two stops in a row are the same station.</p>
        )}
        {arriveWithStays && (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            “Arrive by” works for trips without stays. Choose “Depart after”, or untick “Stay here”.
          </p>
        )}
        {tooManyVia && (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            A search can pass through at most {MAX_VIA_STOPS} stops. Choose to stay at one of them, or remove one.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <p className="w-full text-xs text-zinc-500 sm:w-auto">Times are local time at each station.</p>
          {canClose && (
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg px-3 py-2 text-base underline hover:bg-zinc-100 dark:hover:bg-zinc-900 sm:ml-auto"
            >
              Close
            </button>
          )}
          <button
            type="button"
            onClick={clearTrip}
            disabled={searching || (!anyStation && results.length === 0)}
            className={`rounded-lg border border-zinc-300 px-4 py-2 text-base hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-900 ${
              canClose ? "" : "sm:ml-auto"
            }`}
          >
            Clear
          </button>
          <button
            type="submit"
            disabled={!canSearch}
            className="rounded-lg bg-accent px-5 py-2 text-base font-medium text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {searching ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      <div className="isolate h-64 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100vh-2rem)]">
        <RouteMap connections={chosen} activeIndex={activeLeg} stations={stations} />
      </div>

      <div className="flex flex-col gap-4 lg:col-start-1">
        {!anyStation && results.length === 0 && (
          <RecentSearches searches={recent} onOpen={openRecent} onClearAll={clearRecent} />
        )}
        {results.length > 1 && (
          <LegTabs results={results} chosen={chosen} activeIndex={activeLeg} onChoose={setActiveLeg} />
        )}
        {active?.status === "waiting" && (
          <p className="text-sm text-zinc-500">
            This part is searched once the part before it has a train.
          </p>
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
            selectedIndex={shownIndex(active, isShown)}
            isShown={isShown}
            nightFilter={night}
            stationChanges={stationChanges}
            onAddStationChange={(station) => setStationChange(station, DEFAULT_STATION_CHANGE)}
            sortOrder={sortOrder}
            onSortOrderChange={setSortOrder}
            expanded={active.expanded}
            onSelect={(i) => selectConnection(activeLeg, i)}
            onCollapse={() => updateResult(activeLeg, { expanded: false })}
            // "Arrive by" looks for earlier trains (later ones would arrive too late).
            onLoadMore={
              arrivedBySearch(active)
                ? active.earlierCursor ? () => loadMore(activeLeg, "earlier") : undefined
                : active.laterCursor ? () => loadMore(activeLeg, "later") : undefined
            }
            moreDirection={arrivedBySearch(active) ? "earlier" : "later"}
            loadingMore={active.loadingMore}
            moreError={active.moreError}
          />
        )}
      </div>
    </div>
  );
}
