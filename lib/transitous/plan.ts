// Connections between two stations, on top of Transitous plan.
import { cacheLife } from "next/cache";
import { isNightLeg } from "@/lib/nightTrain";
import { decodePolyline, distanceKm, thinOut } from "@/lib/polyline";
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

/** Points on a drawn track are kept at least this far apart. */
const PATH_POINT_SPACING_KM = 2;

/**
 * Two stops closer than this are treated as the same station.
 * The same station can come from two timetable sources under different names
 * (e.g. "Köpenhamn H" from the Swedish data and "København H" from the Danish).
 */
export const SAME_STATION_KM = 0.3;

function toStop(place: Place, time: string): ConnectionStop {
  return { name: place.name, time, tz: place.tz, track: place.track, lat: place.lat, lon: place.lon };
}

function toPath(leg: PlanLeg) {
  const geometry = leg.legGeometry;
  if (geometry?.points) {
    return thinOut(decodePolyline(geometry.points, geometry.precision), PATH_POINT_SPACING_KM);
  }
  // No track shape: draw a straight line from station to station.
  return thinOut([[leg.from.lat, leg.from.lon], [leg.to.lat, leg.to.lon]], PATH_POINT_SPACING_KM);
}

/** A train ride before we have decided whether it is a night train. */
type Ride = Omit<ConnectionLeg, "night">;

function sameStation(a: ConnectionStop, b: ConnectionStop): boolean {
  return distanceKm([a.lat, a.lon], [b.lat, b.lon]) < SAME_STATION_KM;
}

/**
 * Clean up rides where one station appears twice under different names.
 * - A change at "the same" station gets one name, so it doesn't look like a walk between two stations.
 * - If the same train simply continues (same name, no waiting), the two rides become one.
 */
function tidyLegs(legs: Ride[]): Ride[] {
  const result: Ride[] = [];
  for (const leg of legs) {
    const previous = result[result.length - 1];
    if (!previous || !sameStation(previous.to, leg.from)) {
      result.push(leg);
    } else if (previous.name === leg.name && previous.to.time === leg.from.time) {
      result[result.length - 1] = {
        ...previous,
        headsign: leg.headsign ?? previous.headsign,
        to: leg.to,
        path: [...previous.path, ...leg.path],
      };
    } else {
      result.push({ ...leg, from: { ...leg.from, name: previous.to.name } });
    }
  }
  return result;
}

function toRide(leg: PlanLeg): Ride {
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
    path: toPath(leg),
  };
}

/**
 * Search train connections from one station to another, departing at or after `time`
 * (or, with `arriveBy`, arriving at or before `time`).
 * `time` must be ISO 8601 in UTC, already rounded (it is part of the cache key).
 * `via` (optional, at most 2) are stations the train journey must pass through, in order.
 * `minChangeMinutes` is the shortest time allowed for each change of trains (0 = Transitous' own times per station).
 * `cursor` (optional) comes from an earlier answer and gives the next, later connections.
 *
 * Answers are cached for about 15 minutes. Only a cache miss calls Transitous,
 * and only then do we count the call towards the daily limit.
 */
export async function searchConnections(
  fromStopId: string,
  toStopId: string,
  time: string,
  via: string[] = [],
  minChangeMinutes = 0,
  cursor?: string,
  arriveBy = false,
): Promise<ConnectionsPage> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });

  countPlanCall();
  const plan = await transitousGet<PlanResponse>("v6/plan", {
    fromPlace: fromStopId,
    toPlace: toStopId,
    time,
    numItineraries: String(CONNECTIONS_PER_PAGE),
    // "Arrive by": `time` is the latest arrival instead of the earliest departure.
    ...(arriveBy ? { arriveBy: "true" } : {}),
    // Stops on the way, comma-separated. No minimum stay: staying on the same train is fine.
    ...(via.length > 0 ? { via: via.join(",") } : {}),
    // Shortest time for each change of trains, in minutes.
    ...(minChangeMinutes > 0 ? { minTransferTime: String(minChangeMinutes) } : {}),
    // With a cursor, Transitous wants the original search unchanged plus the cursor.
    ...(cursor ? { pageCursor: cursor } : {}),
    // Trains only (RAIL covers high-speed, long-distance, night, regional and suburban trains).
    transitModes: "RAIL",
    // Track shapes for the map. We skip the walking routes inside stations.
    detailedLegs: "true",
    detailedTransfers: "false",
  });

  const connections = plan.itineraries.map((itinerary): Connection => {
    const rides = itinerary.legs.filter((leg) => leg.mode !== "WALK");
    const first = itinerary.legs[0];
    const last = itinerary.legs[itinerary.legs.length - 1];
    const legs = tidyLegs(rides.map(toRide)).map((ride) => ({ ...ride, night: isNightLeg(ride) }));
    return {
      departure: toStop(rides[0]?.from ?? first.from, itinerary.startTime),
      arrival: toStop(rides[rides.length - 1]?.to ?? last.to, itinerary.endTime),
      duration: itinerary.duration,
      transfers: Math.max(legs.length - 1, 0),
      legs,
    };
  });
  return {
    connections,
    laterCursor: plan.nextPageCursor || undefined,
    earlierCursor: plan.previousPageCursor || undefined,
  };
}
