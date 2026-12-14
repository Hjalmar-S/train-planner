// A trip with several stops: start → stops on the way → destination.
//
// By default a stop on the way is only passed through: the whole trip is searched in one go,
// "via" those stops. If the user chooses to stay at a stop (for some nights), the trip is split there:
// each part between two stays is a "segment" and is searched on its own (one call to /api/plan each).
// The whole trip can be written into the page's URL, so it can be shared and reloaded.

import type { Station } from "@/lib/transitous/types";
import { NIGHT_FILTERS, type NightFilter } from "@/lib/nightTrain";
import { MAX_STATION_CHANGE_TIMES, type StationChangeTimes } from "@/lib/stationChangeTimes";

/** Most stops in one trip (start and destination included). */
export const MAX_STOPS = 8;

/** Transitous can pass through at most this many stops in one search. */
export const MAX_VIA_STOPS = 2;

export const DEFAULT_TIME = "08:00";

/** Longest "shortest time to change trains" the user can choose, in minutes. */
export const MAX_MIN_CHANGE = 180;

/** Is this a valid shortest change time? Whole minutes from 0 (= the timetable's own times) to MAX_MIN_CHANGE. */
export function isValidMinChange(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= 0 && minutes <= MAX_MIN_CHANGE;
}
export const MAX_NIGHTS = 60;

/** A stay at a stop on the way: how many nights, and when to leave afterwards (local time). */
export interface Stay {
  nights: number;
  /** "HH:MM" */
  time: string;
}

export interface TripStop {
  station: Station | null;
  /** null = only pass through (change trains there if needed). Ignored for the start and destination. */
  stay: Stay | null;
}

/** What the user has filled in. */
export interface Trip {
  stops: TripStop[];
  /** Departure from the start: "YYYY-MM-DD" (empty = tomorrow) and "HH:MM". */
  date: string;
  time: string;
  /** true = `date` and `time` are the latest arrival at the destination instead of the departure. Only for trips without stays. */
  arriveBy: boolean;
  /** Shortest time to change trains, in minutes (0 = the timetable's own times). */
  minChange: number;
  /** Show night trains, leave them out, or show only them. */
  night: NightFilter;
  /** The user's own shortest change time at certain stations. */
  stationChanges: StationChangeTimes;
}

/** One part of the trip that is searched at once: from a stop, via some stops, to a stop. */
export interface Segment {
  /** Positions in the list of stops. */
  from: number;
  via: number[];
  to: number;
}

/** Split the trip at every stop where the user stays. */
export function segmentsOf(stops: TripStop[]): Segment[] {
  const segments: Segment[] = [];
  let current: Segment = { from: 0, via: [], to: 0 };
  stops.forEach((stop, i) => {
    if (i === 0) return;
    const isLast = i === stops.length - 1;
    if (isLast || stop.stay) {
      segments.push({ ...current, to: i });
      current = { from: i, via: [], to: 0 };
    } else {
      current.via.push(i);
    }
  });
  return segments;
}

/** "2027-01-20" plus a number of days. */
export function addDays(date: string, days: number): string {
  if (!date) return date;
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---------- the trip in the URL ----------
// ?date=2027-01-20&time=08:00[&arrive=1]&stop=<station>&stay=&stop=<station>&stay=2@10:00&…[&change=20][&night=exclude][&wait=Hamburg Hbf|30…]
// A station is written as id|name|lat|lon|tz|countryCode|area (the browser escapes special characters).
// Each stop has a "stay": empty to pass through, or "<nights>@<time>".

const SEP = "|";
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}$/;
const STAY_PATTERN = /^(\d{1,2})@(\d{2}:\d{2})$/;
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

function textToStay(text: string | undefined): Stay | null {
  const match = text?.match(STAY_PATTERN);
  if (!match) return null;
  return { nights: Math.min(Number(match[1]), MAX_NIGHTS), time: match[2] };
}

/** The trip as URL search parameters. Stops that are not chosen yet are left empty. */
export function tripToSearchParams(trip: Trip): URLSearchParams {
  const params = new URLSearchParams();
  if (trip.date) params.set("date", trip.date);
  params.set("time", trip.time);
  if (trip.arriveBy) params.set("arrive", "1");
  // The filters are only written when they differ from the default, to keep the address short.
  if (trip.minChange > 0) params.set("change", String(trip.minChange));
  if (trip.night !== "include") params.set("night", trip.night);
  for (const [station, minutes] of Object.entries(trip.stationChanges)) {
    params.append("wait", `${station.replaceAll(SEP, "/")}${SEP}${minutes}`);
  }
  trip.stops.forEach((stop, i) => {
    params.append("stop", stop.station ? stationToText(stop.station) : "");
    const onTheWay = i > 0 && i < trip.stops.length - 1;
    params.append("stay", onTheWay && stop.stay ? `${stop.stay.nights}@${stop.stay.time}` : "");
  });
  return params;
}

/** Read a trip from the URL. Returns null if there is none, or if it can't be read. */
export function tripFromSearchParams(params: URLSearchParams): Trip | null {
  const stopTexts = params.getAll("stop").slice(0, MAX_STOPS);
  if (stopTexts.length < 2) return null;
  const stays = params.getAll("stay");
  const date = params.get("date") ?? "";
  const time = params.get("time") ?? "";
  const minChange = Number(params.get("change"));
  const night = params.get("night") as NightFilter;
  const stationChanges: StationChangeTimes = {};
  for (const text of params.getAll("wait").slice(0, MAX_STATION_CHANGE_TIMES)) {
    const [station, minutes] = text.split(SEP);
    const value = Number(minutes);
    if (station && station.length <= MAX_PART_LENGTH && isValidMinChange(value)) stationChanges[station] = value;
  }
  return {
    stops: stopTexts.map((text, i) => ({
      station: text ? textToStation(text) : null,
      stay: i > 0 && i < stopTexts.length - 1 ? textToStay(stays[i]) : null,
    })),
    // A missing date becomes tomorrow.
    date: DATE_PATTERN.test(date) ? date : "",
    time: TIME_PATTERN.test(time) ? time : DEFAULT_TIME,
    arriveBy: params.get("arrive") === "1",
    minChange: isValidMinChange(minChange) ? minChange : 0,
    night: NIGHT_FILTERS.includes(night) ? night : "include",
    stationChanges,
  };
}
