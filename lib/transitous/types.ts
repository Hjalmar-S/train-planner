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
