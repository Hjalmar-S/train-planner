// Is a train ride a night train?
//
// Timetables (GTFS) rarely mark night trains, so we use a simple rule:
// 1. Transitous says the ride is a night train (mode NIGHT_RAIL), or
// 2. the train's name is a known night-train brand (Nightjet, EuroNight, …), or
// 3. it leaves in the evening and arrives the next morning, each in the station's local time.

import type { Connection, ConnectionLeg } from "@/lib/transitous/types";
import { daysLater, localMinutes } from "@/lib/time";

/** Leaves at or after this local time (18:00; e.g. Stockholm–Narvik leaves around 18) ... */
export const NIGHT_DEPARTS_AFTER_MINUTES = 18 * 60;
/** ... and arrives on a later day, at or after this local time (05:00). */
export const NIGHT_ARRIVES_AFTER_MINUTES = 5 * 60;

/** Train numbers of night trains, e.g. "NJ 491" or "EN 40457". */
const NIGHT_NUMBER_PATTERN = /\b(NJ|EN) ?\d/;
/** Names of night-train brands. */
const NIGHT_BRAND_PATTERN = /nightjet|euronight|european sleeper/i;

/** What the three settings mean: show all trains, leave night trains out, or show only night trains. */
export type NightFilter = "include" | "exclude" | "only";
export const NIGHT_FILTERS: NightFilter[] = ["include", "exclude", "only"];

export function isNightLeg(leg: Pick<ConnectionLeg, "mode" | "name" | "longName" | "from" | "to">): boolean {
  if (leg.mode === "NIGHT_RAIL") return true;
  const names = `${leg.name} ${leg.longName ?? ""}`;
  if (NIGHT_NUMBER_PATTERN.test(names) || NIGHT_BRAND_PATTERN.test(names)) return true;
  const leavesInEvening = localMinutes(leg.from.time, leg.from.tz) >= NIGHT_DEPARTS_AFTER_MINUTES;
  const arrivesNextMorning =
    daysLater(leg.from, leg.to) >= 1 && localMinutes(leg.to.time, leg.to.tz) >= NIGHT_ARRIVES_AFTER_MINUTES;
  return leavesInEvening && arrivesNextMorning;
}

/** A connection "has a night train" if any of its rides is one. */
export function hasNightTrain(connection: Connection): boolean {
  return connection.legs.some((leg) => leg.night);
}

/** Should this connection be shown with the chosen night-train setting? */
export function passesNightFilter(connection: Connection, filter: NightFilter): boolean {
  if (filter === "include") return true;
  return filter === "only" ? hasNightTrain(connection) : !hasNightTrain(connection);
}
