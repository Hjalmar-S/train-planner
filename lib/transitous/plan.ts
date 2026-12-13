// Connections between two stations, on top of Transitous plan.
import { cacheLife } from "next/cache";
import { transitousGet } from "./client";
import { countPlanCall } from "./planLimit";
import type {
  Connection,
  ConnectionLeg,
  ConnectionsPage,
  ConnectionStop,
  Place,
  PlanLeg,
  PlanResponse,
} from "./types";

/** How many connections we ask for per search (Transitous default is 5). */
const CONNECTIONS_PER_PAGE = 8;

function toStop(place: Place, time: string): ConnectionStop {
  return { name: place.name, time, tz: place.tz, track: place.track };
}

function toLeg(leg: PlanLeg): ConnectionLeg {
  const name =
    leg.displayName || leg.routeShortName || leg.tripShortName || leg.routeLongName || "Train";
  // Only show the long name (e.g. "X2000") if it says something the short name doesn't.
  const longName =
    leg.routeLongName && !name.includes(leg.routeLongName) ? leg.routeLongName : undefined;
  return {
    name,
    longName,
    mode: leg.mode,
    operator: leg.agencyName || undefined,
    headsign: leg.headsign || undefined,
    from: toStop(leg.from, leg.startTime),
    to: toStop(leg.to, leg.endTime),
  };
}

/**
 * Search train connections from one station to another, departing at or after `time`.
 * `time` must be ISO 8601 in UTC, already rounded (it is part of the cache key).
 * `cursor` (optional) comes from an earlier answer and gives the next, later connections.
 *
 * Answers are cached for about 15 minutes. Only a cache miss calls Transitous,
 * and only then do we count the call towards the daily limit.
 */
export async function searchConnections(
  fromStopId: string,
  toStopId: string,
  time: string,
  cursor?: string,
): Promise<ConnectionsPage> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });

  countPlanCall();
  const plan = await transitousGet<PlanResponse>("v6/plan", {
    fromPlace: fromStopId,
    toPlace: toStopId,
    time,
    numItineraries: String(CONNECTIONS_PER_PAGE),
    // With a cursor, Transitous wants the original search unchanged plus the cursor.
    ...(cursor ? { pageCursor: cursor } : {}),
    // Trains only (RAIL covers high-speed, long-distance, night, regional and suburban trains).
    transitModes: "RAIL",
    // We don't draw a map yet (phase 3), so skip the line shapes. Keeps the answer small.
    detailedLegs: "false",
    detailedTransfers: "false",
  });

  const connections = plan.itineraries.map((itinerary): Connection => {
    const rides = itinerary.legs.filter((leg) => leg.mode !== "WALK");
    const first = itinerary.legs[0];
    const last = itinerary.legs[itinerary.legs.length - 1];
    return {
      departure: toStop(rides[0]?.from ?? first.from, itinerary.startTime),
      arrival: toStop(rides[rides.length - 1]?.to ?? last.to, itinerary.endTime),
      duration: itinerary.duration,
      transfers: itinerary.transfers,
      legs: rides.map(toLeg),
    };
  });
  return { connections, laterCursor: plan.nextPageCursor || undefined };
}
