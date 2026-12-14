// Order of the suggested connections in the list. Sorting only changes how the list is shown:
// it needs no new search, and the connections keep their place in the full list behind the scenes.

import type { Connection } from "@/lib/transitous/types";

export type SortOrder = "departure" | "duration" | "changes";

export const SORT_LABELS: Record<SortOrder, string> = {
  departure: "Departure time",
  duration: "Shortest travel time",
  changes: "Fewest changes",
};

const byDeparture = (a: Connection, b: Connection) => Date.parse(a.departure.time) - Date.parse(b.departure.time);
const byDuration = (a: Connection, b: Connection) => a.duration - b.duration;
const byChanges = (a: Connection, b: Connection) => a.transfers - b.transfers;

/**
 * Compares two connections for the chosen order. Ties are settled by the next most useful
 * thing: fewest changes → shortest time → earliest departure.
 */
export function compareConnections(order: SortOrder, a: Connection, b: Connection): number {
  switch (order) {
    case "duration":
      return byDuration(a, b) || byChanges(a, b) || byDeparture(a, b);
    case "changes":
      return byChanges(a, b) || byDuration(a, b) || byDeparture(a, b);
    default:
      return byDeparture(a, b);
  }
}
