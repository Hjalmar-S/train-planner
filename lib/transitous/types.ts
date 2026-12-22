// Types for the Transitous (MOTIS 2) API.
// Source: https://github.com/motis-project/motis/blob/master/openapi.yaml
// Only the fields we use are typed here.

/** Kind of location returned by geocode. */
export type LocationType = "ADDRESS" | "PLACE" | "STOP";

/** Transport modes (subset of the MOTIS `Mode` enum that we care about). */
export type Mode =
  | "RAIL"
  | "HIGHSPEED_RAIL"
  | "LONG_DISTANCE"
  | "NIGHT_RAIL"
  | "REGIONAL_FAST_RAIL"
  | "REGIONAL_RAIL"
  | "SUBURBAN"
  | "SUBWAY"
  | "TRAM"
  | "BUS"
  | "COACH"
  | "FERRY"
  | (string & {}); // other values exist; keep the type open

/** Administrative area (country, region, city, ...). */
export interface Area {
  name: string;
  adminLevel: number;
  matched: boolean;
  unique?: boolean;
  /** The area that is best shown to the user (usually the city). */
  default?: boolean;
}

/** One result from GET /api/v1/geocode. */
export interface GeocodeMatch {
  type: LocationType;
  name: string;
  id: string;
  lat: number;
  lon: number;
  /** ISO 3166-1 country code, e.g. "DE". */
  country?: string;
  /** Time zone name, e.g. "Europe/Berlin". */
  tz?: string;
  areas: Area[];
  score: number;
  modes?: Mode[];
  importance?: number;
}

/** A station as our own API returns it to the browser. */
export interface Station {
  id: string;
  name: string;
  /** True if this is the city's main station. */
  main?: boolean;
  /** City or municipality, if it adds information beyond the name. */
  area?: string;
  /** ISO country code, e.g. "DE". */
  countryCode?: string;
  /** Country name in English, e.g. "Germany". */
  country?: string;
  lat: number;
  lon: number;
  tz?: string;
}

// ---------- plan (GET /api/v6/plan) ----------

/** A stop or point in a plan answer. Times are ISO 8601 in UTC. */
export interface Place {
  name: string;
  stopId?: string;
  lat: number;
  lon: number;
  /** Time zone of the stop, e.g. "Europe/Berlin". */
  tz?: string;
  arrival?: string;
  departure?: string;
  scheduledArrival?: string;
  scheduledDeparture?: string;
  track?: string;
  scheduledTrack?: string;
  cancelled?: boolean;
}

/** A line encoded with Google's polyline format. */
export interface EncodedPolyline {
  points: string;
  /** Number of decimals in the coordinates (6 for /api/v6/plan). */
  precision: number;
  /** Number of points in the line. */
  length: number;
}

/** One part of an itinerary: a train ride or a walk between platforms/stations. */
export interface PlanLeg {
  mode: Mode | "WALK";
  from: Place;
  to: Place;
  /** Seconds. */
  duration: number;
  startTime: string;
  endTime: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  realTime: boolean;
  headsign?: string;
  agencyName?: string;
  agencyUrl?: string;
  routeShortName?: string;
  routeLongName?: string;
  tripShortName?: string;
  /** Name to show, e.g. "ICE 873". */
  displayName?: string;
  cancelled?: boolean;
  /** The track the train runs on. Empty when `detailedLegs=false`. */
  legGeometry?: EncodedPolyline;
}

/** One suggested journey from start to destination. */
export interface Itinerary {
  /** Seconds. */
  duration: number;
  startTime: string;
  endTime: string;
  transfers: number;
  legs: PlanLeg[];
}

/** Answer from GET /api/v6/plan (only the fields we use). */
export interface PlanResponse {
  from: Place;
  to: Place;
  itineraries: Itinerary[];
  previousPageCursor?: string;
  nextPageCursor?: string;
}

// ---------- our own /api/plan answer ----------

/** A stop as our /api/plan returns it. */
export interface ConnectionStop {
  name: string;
  /** ISO 8601, UTC. */
  time: string;
  /** Time zone used to show the time (the station's local time). */
  tz?: string;
  track?: string;
  lat: number;
  lon: number;
}

/** A point on the map: [latitude, longitude]. */
export type LatLon = [number, number];

/** One train ride in a connection. */
export interface ConnectionLeg {
  /** e.g. "ICE 873" or "525". */
  name: string;
  /** e.g. "X2000", if it adds information. */
  longName?: string;
  mode: Mode;
  operator?: string;
  headsign?: string;
  from: ConnectionStop;
  to: ConnectionStop;
  /** The track the train runs on, thinned out to keep the answer small. */
  path: LatLon[];
  /** Counted as a night train (see lib/nightTrain.ts). */
  night: boolean;
}

/** One suggested journey, simplified for the browser. */
export interface Connection {
  departure: ConnectionStop;
  arrival: ConnectionStop;
  /** Seconds. */
  duration: number;
  transfers: number;
  /** Only the train rides; walks between platforms are left out. */
  legs: ConnectionLeg[];
}

/** What our /api/plan returns. */
export interface ConnectionsPage {
  connections: Connection[];
  /** Pass back as `cursor` to get the next, later connections. */
  laterCursor?: string;
  /** Pass back as `cursor` to get earlier connections (used with "arrive by"). */
  earlierCursor?: string;
}
