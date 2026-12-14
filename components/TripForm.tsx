"use client";

// Start, destination and departure time for one leg, plus the list of connections.
// Searching only starts when the user clicks "Search" (each search may cost a call to Transitous).

import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import type { Connection, ConnectionsPage, Station } from "@/lib/transitous/types";
import { localToUtc, todayIn } from "@/lib/time";
import StationSearch from "./StationSearch";
import ConnectionList from "./ConnectionList";

// Leaflet reads `window` when it is imported, so the map is only loaded in the browser.
const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-zinc-100 dark:bg-zinc-900" />,
});

type Status = "idle" | "loading" | "done" | "error";

/** Ask our own /api/plan. Throws an Error with a readable message if it fails. */
async function fetchConnections(params: URLSearchParams): Promise<ConnectionsPage> {
  const res = await fetch(`/api/plan?${params}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Search failed.");
  return data;
}

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-zinc-700";

/** Tomorrow's date never needs to update while the page is open, so there is nothing to subscribe to. */
function noSubscription() {
  return () => {};
}

export default function TripForm() {
  const [from, setFrom] = useState<Station | null>(null);
  const [to, setTo] = useState<Station | null>(null);
  // Default: tomorrow at 08:00, in the departure station's local time.
  // "Tomorrow" is read in the browser, not when the page is built on the server.
  const defaultDate = useSyncExternalStore(noSubscription, () => todayIn(undefined, 1), () => "");
  const [chosenDate, setDate] = useState<string | null>(null);
  const date = chosenDate ?? defaultDate;
  const [time, setTime] = useState("08:00");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [connections, setConnections] = useState<Connection[]>([]);
  /** The connection shown on the map and opened in the list. */
  const [selectedIndex, setSelectedIndex] = useState(0);
  /** Whether the selected connection's details are open in the list. The map keeps showing it either way. */
  const [expanded, setExpanded] = useState(true);
  // For "Later trains": the search we did, and where Transitous said the next page starts.
  const [lastSearch, setLastSearch] = useState<URLSearchParams | null>(null);
  const [laterCursor, setLaterCursor] = useState<string | undefined>();
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");

  const canSearch = from !== null && to !== null && date !== "" && time !== "" && status !== "loading";

  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (!from || !to) return;

    const departure = localToUtc(date, time, from.tz);
    const params = new URLSearchParams({ from: from.id, to: to.id, time: departure.toISOString() });

    setStatus("loading");
    setMoreError("");
    try {
      const page = await fetchConnections(params);
      setConnections(page.connections);
      setSelectedIndex(0);
      setExpanded(true);
      setLastSearch(params);
      setLaterCursor(page.laterCursor);
      setStatus("done");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Search failed.");
      setStatus("error");
    }
  }

  /** Fetch the next, later connections and add them to the end of the list. */
  async function loadLater() {
    if (!lastSearch || !laterCursor) return;
    const params = new URLSearchParams(lastSearch);
    params.set("cursor", laterCursor);

    setLoadingMore(true);
    setMoreError("");
    try {
      const page = await fetchConnections(params);
      setConnections((current) => [...current, ...page.connections]);
      setLaterCursor(page.laterCursor);
    } catch (error) {
      setMoreError(error instanceof Error ? error.message : "Search failed.");
    } finally {
      setLoadingMore(false);
    }
  }

  /** Clicking the open connection closes it; clicking another one opens that one instead. */
  function selectConnection(index: number) {
    if (index === selectedIndex) {
      setExpanded((open) => !open);
    } else {
      setSelectedIndex(index);
      setExpanded(true);
    }
  }

  const selected = status === "done" ? connections[selectedIndex] : undefined;

  return (
    // Desktop: form and list on the left, map on the right (it stays in view while scrolling).
    // Phone: form, then map, then list.
    <div className="grid items-start gap-4 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
      <form
        onSubmit={search}
        className="flex flex-col gap-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
      >
        <div className="flex flex-col gap-4 md:flex-row">
          <StationSearch label="From" placeholder="e.g. Stockholm" value={from} onChange={setFrom} />
          <StationSearch label="To" placeholder="e.g. Berlin" value={to} onChange={setTo} />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <label className="block sm:w-44">
            <span className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">Date</span>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block sm:w-32">
            <span className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Depart after
            </span>
            <input
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            disabled={!canSearch}
            className="rounded-lg bg-zinc-900 px-5 py-2 text-base font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 sm:ml-auto"
          >
            {status === "loading" ? "Searching…" : "Search"}
          </button>
        </div>
        <p className="text-xs text-zinc-500">Times are local time at each station.</p>
      </form>

      <div className="isolate h-64 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100vh-2rem)]">
        <RouteMap connection={selected} />
      </div>

      <div className="flex flex-col gap-4 lg:col-start-1">
        {status === "error" && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {errorMessage}
          </p>
        )}
        {status === "done" && (
          <ConnectionList
            connections={connections}
            selectedIndex={selectedIndex}
            expanded={expanded}
            onSelect={selectConnection}
            onCollapse={() => setExpanded(false)}
            onLoadLater={laterCursor ? loadLater : undefined}
            loadingLater={loadingMore}
            laterError={moreError}
          />
        )}
      </div>
    </div>
  );
}
