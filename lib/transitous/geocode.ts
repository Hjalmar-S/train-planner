// Station search on top of Transitous geocode.
import { cacheLife } from "next/cache";
import { transitousGet } from "./client";
import type { GeocodeMatch, Mode, Station } from "./types";

/** A stop counts as a train station if it has at least one of these modes. */
const TRAIN_MODES: Mode[] = [
  "RAIL",
  "HIGHSPEED_RAIL",
  "LONG_DISTANCE",
  "NIGHT_RAIL",
  "REGIONAL_FAST_RAIL",
  "REGIONAL_RAIL",
  "SUBURBAN",
];

/** How many matches we ask Transitous for (some are bus/tram stops or duplicates that we drop). */
const FETCH_COUNT = 20;
/** How many stations we show in the dropdown. */
export const MAX_STATIONS = 8;

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

function countryName(code?: string): string | undefined {
  if (!code) return undefined;
  try {
    return countryNames.of(code.toUpperCase());
  } catch {
    return undefined;
  }
}

function isTrainStation(match: GeocodeMatch): boolean {
  return match.type === "STOP" && (match.modes ?? []).some((m) => TRAIN_MODES.includes(m));
}

function toStation(match: GeocodeMatch): Station {
  // The "default" area is usually the city. Only show it if the name doesn't already contain it.
  const city = match.areas.find((a) => a.default)?.name;
  const area = city && !match.name.toLowerCase().includes(city.toLowerCase()) ? city : undefined;
  return {
    id: match.id,
    name: match.name,
    area,
    countryCode: match.country,
    country: countryName(match.country),
    lat: match.lat,
    lon: match.lon,
    tz: match.tz,
  };
}

/**
 * Search train stations by name. Results are cached for about a day
 * (stations rarely change), so repeated searches don't hit Transitous.
 * `query` should already be normalised (trimmed, lower case).
 */
export async function searchStations(query: string): Promise<Station[]> {
  "use cache";
  cacheLife("days");

  const matches = await transitousGet<GeocodeMatch[]>("v1/geocode", {
    text: query,
    type: "STOP",
    language: "en",
    // Ranks train stations first. Without it, e.g. "madrid" only returns bus stops named Madrid.
    // It is not a strict filter, so we still check the modes ourselves below.
    mode: "RAIL",
    numResults: String(FETCH_COUNT),
  });

  const stations: Station[] = [];
  const seen = new Set<string>();
  for (const match of matches) {
    if (!isTrainStation(match)) continue;
    // The same station can come from several data feeds. Keep the first (best) one.
    // "Paris-Est" and "Paris Est" count as the same name.
    const key = `${match.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")}|${match.country}`;
    if (seen.has(key)) continue;
    seen.add(key);
    stations.push(toStation(match));
    if (stations.length >= MAX_STATIONS) break;
  }
  return stations;
}
