// A trip with several stops: start → stop 1 → stop 2 → … → destination.
// Between two stops there is a leg, which is searched on its own (one call to /api/plan per leg).
// The whole trip can be written into the page's URL, so it can be shared and reloaded.

import type { Station } from "@/lib/transitous/types";

/** Most stops in one trip (start and destination included). Each leg costs one search. */
export const MAX_STOPS = 8;

/** When one leg leaves: a local date and time at its departure station. */
export interface LegTime {
  /** "YYYY-MM-DD" */
  date: string;
  /** "HH:MM" */
  time: string;
}

/** What the user has filled in. `stops[i]` → `stops[i + 1]` is leg `i`, leaving at `legs[i]`. */
export interface Trip {
  stops: (Station | null)[];
  legs: LegTime[];
}

export const DEFAULT_TIME = "08:00";

/** "2027-01-20" plus a number of days. */
export function addDays(date: string, days: number): string {
  if (!date) return date;
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from one "YYYY-MM-DD" to another. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

// ---------- the trip in the URL ----------
// ?stop=<station>&stop=<station>&…&leg=2027-01-20T08:00&leg=…
// A station is written as id|name|lat|lon|tz|countryCode|area (the browser escapes special characters).

const SEP = "|";
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}$/;
const MAX_PART_LENGTH = 200;

function stationToText(station: Station): string {
  const parts = [
    station.id,
    station.name,
    station.lat.toFixed(5),
    station.lon.toFixed(5),
    station.tz ?? "",
    station.countryCode ?? "",
    station.area ?? "",
  ];
  // A "|" inside a name would break the format, so it is replaced.
  return parts.map((p) => p.replaceAll(SEP, "/")).join(SEP);
}

/** Country name in English from a code like "DE", so it doesn't have to be in the URL. */
function countryName(code: string): string | undefined {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code);
  } catch {
    return undefined;
  }
}

function textToStation(text: string): Station | null {
  const [id, name, lat, lon, tz, countryCode, area] = text.split(SEP);
  const latNum = Number(lat);
  const lonNum = Number(lon);
  if (!id || !name || id.length > MAX_PART_LENGTH || name.length > MAX_PART_LENGTH) return null;
  if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) return null;
  return {
    id,
    name,
    lat: latNum,
    lon: lonNum,
    tz: tz || undefined,
    countryCode: countryCode || undefined,
    country: countryCode ? countryName(countryCode) : undefined,
    area: area || undefined,
  };
}

/** The trip as URL search parameters. Stops that are not chosen yet are left empty. */
export function tripToSearchParams(trip: Trip): URLSearchParams {
  const params = new URLSearchParams();
  for (const stop of trip.stops) params.append("stop", stop ? stationToText(stop) : "");
  for (const leg of trip.legs) params.append("leg", `${leg.date}T${leg.time}`);
  return params;
}

/** Read a trip from the URL. Returns null if there is none, or if it can't be read. */
export function tripFromSearchParams(params: URLSearchParams): Trip | null {
  const stopTexts = params.getAll("stop").slice(0, MAX_STOPS);
  if (stopTexts.length < 2) return null;
  const stops = stopTexts.map((text) => (text ? textToStation(text) : null));

  const legTexts = params.getAll("leg");
  const legs: LegTime[] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const [date = "", time = ""] = (legTexts[i] ?? "").split("T");
    legs.push({
      // A missing date is filled in later (from the leg before, or tomorrow).
      date: DATE_PATTERN.test(date) ? date : "",
      time: TIME_PATTERN.test(time) ? time : DEFAULT_TIME,
    });
  }
  return { stops, legs };
}
