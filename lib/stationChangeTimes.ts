// The user's own shortest change time at certain stations, e.g. "at least 30 min in Hamburg Hbf".
//
// Transitous only takes one change time for the whole search, so these are checked here instead,
// on connections we already have: a connection with a shorter change at such a station is hidden.
// That costs no new search, but sometimes the user needs "Later trains" to find one that fits.

import type { Connection } from "@/lib/transitous/types";

/** Station name -> shortest change there, in minutes. */
export type StationChangeTimes = Record<string, number>;

/** Most stations with their own change time (keeps the URL short). */
export const MAX_STATION_CHANGE_TIMES = 10;

/** Minutes the user gets when they first choose their own time at a station. */
export const DEFAULT_STATION_CHANGE = 30;

/** Every change in the connection: where it is and how many minutes it gives. */
export function changesOf(connection: Connection): { station: string; minutes: number }[] {
  return connection.legs.slice(1).map((leg, i) => ({
    station: leg.from.name,
    minutes: Math.round((Date.parse(leg.from.time) - Date.parse(connection.legs[i].to.time)) / 60_000),
  }));
}

/** Does every change in the connection give at least the time the user chose for that station? */
export function passesStationChangeTimes(connection: Connection, rules: StationChangeTimes): boolean {
  return changesOf(connection).every(({ station, minutes }) => rules[station] === undefined || minutes >= rules[station]);
}
