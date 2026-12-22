// Tidies the station search results:
// 1. the same station from several timetable sources becomes one result
// 2. the city's main station comes first
import { distanceKm } from "@/lib/polyline";
import { SAME_STATION_KM } from "./plan";
import type { GeocodeMatch, Mode } from "./types";

/** Last word of the name of a city's main station, in different languages (see `words`). */
const MAIN_WORDS = new Set([
  "hbf", "hauptbahnhof", "hb", // German
  "c", "central", "centralstation", // Swedish, English
  "h", "hovedbanegard", // Danish
  "s", "sentralstasjon", // Norwegian (Oslo S)
  "centraal", // Dutch
  "centrale", "cle", "termini", // Italian
  "hln", // Czech and Slovak (hl.n., hl.st., hlavní nádraží)
  "glowny", "centralna", // Polish
  "keleti", // Budapest has no "central" station; Keleti has most international trains
]);

/** Words that only mean "station", so they say nothing about which station it is. */
const STATION_WORDS = new Set(["station", "st", "stasjon", "bahnhof", "bf", "pu"]);

/** Modes that show that long-distance trains stop here, not only local trains. */
const LONG_DISTANCE_MODES: Mode[] = ["HIGHSPEED_RAIL", "LONG_DISTANCE", "NIGHT_RAIL"];

/** Closer than this, two long-distance stations are the same even if the names differ. */
const SAME_SPOT_KM = 0.15;

/** Main stations with the same name may be this far apart and still be the same. */
const SAME_MAIN_STATION_KM = 5;

/** Lower-case words without accents and punctuation: "Malmö C" -> ["malmo", "c"]. */
function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .replace(/ø/g, "o")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\bhl\.\s*(n|st)\.|\bhlavni nadrazi\b/g, "hln")
    .replace(/\bf\.s\./g, "") // "Torino Porta Susa F.S.": the Italian railways, not a main station
    .replace(/\bc\.le\b/g, "cle")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** The words of a station name, without words that only mean "station". */
function nameWords(name: string): string[] {
  return words(name).filter((word) => !STATION_WORDS.has(word));
}

function hasMainName(match: GeocodeMatch): boolean {
  const last = nameWords(match.name).at(-1);
  return last !== undefined && MAIN_WORDS.has(last);
}

function hasLongDistance(match: GeocodeMatch): boolean {
  return (match.modes ?? []).some((mode) => LONG_DISTANCE_MODES.includes(mode));
}

/**
 * True for a city's main station. The name is not enough: Bruxelles-Central
 * only has local trains, the big station there is Bruxelles-Midi.
 */
export function isMainStation(match: GeocodeMatch): boolean {
  return hasMainName(match) && hasLongDistance(match);
}

/** "Stockholm C" and "Stockholm Central" are the same station. "Stockholm City" next door is not. */
function isSameStation(a: GeocodeMatch, b: GeocodeMatch): boolean {
  if (a.id === b.id) return true; // one station can have several names
  const distance = distanceKm([a.lat, a.lon], [b.lat, b.lon]);
  // Two long-distance stations on the same spot, e.g. "Barcelona Sants" and "Barcelone-Sants".
  if (distance < SAME_SPOT_KM && hasLongDistance(a) && hasLongDistance(b)) return true;
  const sameName = nameWords(a.name).join("") === nameWords(b.name).join("");
  const bothMain = hasMainName(a) && hasMainName(b);
  // A city has one main station, but some sources give its position a few km off (Praha hl.n.).
  if (sameName && bothMain) return distance < SAME_MAIN_STATION_KM;
  return distance < SAME_STATION_KM && (sameName || bothMain);
}

/** How well a text fits what the user typed: 2 = whole words, 1 = start of a word, 0 = something else. */
function textFit(text: string, query: string): number {
  const name = `${words(text).join(" ")} `;
  const typed = words(query).join(" ");
  if (name.startsWith(`${typed} `)) return 2;
  return name.startsWith(typed) ? 1 : 0;
}

/**
 * Merge duplicates and put the main station first.
 * Order: how well the name (or the city) fits the text, then main station, then stations
 * with long-distance trains, then Transitous' own measure of how important the station is.
 */
export function rankStations(matches: GeocodeMatch[], query: string): GeocodeMatch[] {
  const groups: { best: GeocodeMatch; members: GeocodeMatch[]; fit: number }[] = [];
  for (const match of matches) {
    const city = match.areas.find((area) => area.default)?.name ?? "";
    const fit = Math.max(textFit(match.name, query), textFit(city, query));
    const group = groups.find((g) => g.members.some((member) => isSameStation(member, match)));
    if (!group) {
      groups.push({ best: match, members: [match], fit });
      continue;
    }
    group.members.push(match);
    // Keep the most important one: it is the one with the most trains.
    // If they are equal, prefer the name of a main station ("Hamburg Hbf" over "ZOB Hamburg").
    const difference = (match.importance ?? 0) - (group.best.importance ?? 0);
    if (difference > 0 || (difference === 0 && isMainStation(match) && !isMainStation(group.best))) {
      group.best = match;
    }
    group.fit = Math.max(group.fit, fit);
  }

  return groups
    .sort((a, b) => {
      if (a.fit !== b.fit) return b.fit - a.fit;
      if (a.fit === 0) return 0; // keep the order from Transitous
      return (
        Number(isMainStation(b.best)) - Number(isMainStation(a.best)) ||
        Number(hasLongDistance(b.best)) - Number(hasLongDistance(a.best)) ||
        (b.best.importance ?? 0) - (a.best.importance ?? 0)
      );
    })
    .map((group) => group.best);
}
