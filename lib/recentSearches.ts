// The last few trips the user searched for, so they can be opened again (for example after "Clear").
//
// They are kept in the browser's localStorage: only on the user's own device, never sent to our server.
// Each trip is saved as the same text that we put in the page's URL (see tripToSearchParams).

import type { Trip } from "@/lib/trip";
import { tripFromSearchParams, tripToSearchParams } from "@/lib/trip";

const STORAGE_KEY = "recentSearches";
/** How many trips to remember. */
export const MAX_RECENT = 5;
/** Fired in this tab when the list changes (the "storage" event only reaches other tabs). */
const CHANGE_EVENT = "recentsearcheschange";

export interface RecentSearch {
  /** The trip, written as URL search parameters. */
  query: string;
  /** "Stockholm Central → Berlin Hbf", for the list. */
  label: string;
  /** The departure date that was searched ("YYYY-MM-DD"). */
  date: string;
}

/** The stored list as raw text (stable between calls, so React can compare it). */
function readRaw(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return ""; // localStorage can be turned off, e.g. in some private windows
  }
}

/** Turn the stored text into a list. Anything that can't be read is skipped. */
export function parseRecent(raw: string): RecentSearch[] {
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (item): item is RecentSearch =>
          typeof item?.query === "string" && typeof item?.label === "string" && typeof item?.date === "string",
      )
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function write(list: RecentSearch[]) {
  try {
    if (list.length === 0) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Not saving the history is fine; the search itself still works.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Put a searched trip first in the list. The same trip searched again only appears once. */
export function saveRecent(trip: Trip) {
  const stations = trip.stops.flatMap((s) => (s.station ? [s.station.name] : []));
  const item: RecentSearch = {
    query: tripToSearchParams(trip).toString(),
    label: stations.join(" → "),
    date: trip.date,
  };
  const others = parseRecent(readRaw()).filter((r) => r.query !== item.query);
  write([item, ...others].slice(0, MAX_RECENT));
}

export function clearRecent() {
  write([]);
}

/** Read a saved trip back. A date that has passed becomes empty (= tomorrow). */
export function recentToTrip(recent: RecentSearch, today: string): Trip | null {
  const trip = tripFromSearchParams(new URLSearchParams(recent.query));
  if (trip && trip.date < today) trip.date = "";
  return trip;
}

// For React's useSyncExternalStore: read the list and listen for changes.
export function subscribeRecent(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}
export const getRecentRaw = readRaw;
/** On the server there is no localStorage, so the list is empty there. */
export const getRecentRawOnServer = () => "";
