// GET /api/plan?from=<stopId>&to=<stopId>&time=<ISO 8601 UTC>[&via=<stopId>…][&minChange=<minutes>][&arriveBy=1][&cursor=<laterCursor or earlierCursor>]
// With arriveBy=1, `time` is the latest arrival at the destination instead of the earliest departure.
// Returns train connections for one leg of a trip. Calls Transitous plan (cached, with a daily cap).
import type { NextRequest } from "next/server";
import { searchConnections } from "@/lib/transitous/plan";
import { isValidMinChange, MAX_VIA_STOPS } from "@/lib/trip";
import { planLimitReached } from "@/lib/transitous/planLimit";

/** Times are rounded down to this many minutes, so similar searches share a cache entry. */
const ROUND_MINUTES = 15;
const MAX_ID_LENGTH = 200;
/** Transitous page cursors look like "LATER|1800440520". */
const CURSOR_PATTERN = /^(EARLIER|LATER)\|\d{1,12}$/;

function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const time = new Date(params.get("time") ?? "");
  const cursor = params.get("cursor") ?? undefined;
  // Stations to pass through on the way (at most 2, a Transitous limit).
  const via = params.getAll("via");
  // Shortest time to change trains, in minutes (0 = the timetable's own times).
  const minChange = Number(params.get("minChange") ?? "0");
  // "Arrive by": `time` is the latest arrival instead of the earliest departure.
  const arriveBy = params.get("arriveBy") === "1";

  if (!from || !to || from.length > MAX_ID_LENGTH || to.length > MAX_ID_LENGTH) {
    return badRequest("Choose both a start and a destination station.");
  }
  if (from === to) {
    return badRequest("Start and destination are the same station.");
  }
  if (Number.isNaN(time.getTime())) {
    return badRequest("Choose a valid date and time.");
  }

  if (via.length > MAX_VIA_STOPS) {
    return badRequest(`At most ${MAX_VIA_STOPS} stops to pass through in one search.`);
  }
  if (via.some((id) => !id || id.length > MAX_ID_LENGTH || id.includes(","))) {
    return badRequest("Invalid stop on the way.");
  }
  const allStops = [from, ...via, to];
  if (allStops.some((id, i) => i > 0 && id === allStops[i - 1])) {
    return badRequest("Two stops in a row are the same station.");
  }

  if (!isValidMinChange(minChange)) {
    return badRequest("Invalid minimum change time.");
  }

  if (cursor && !CURSOR_PATTERN.test(cursor)) {
    return badRequest("Invalid page.");
  }

  // Departing: round down (we may show a train leaving a few minutes early, which is harmless).
  // Arriving: round up, and below we drop the trains that arrive after the time the user asked for.
  const step = ROUND_MINUTES * 60_000;
  const roundTo = arriveBy ? Math.ceil : Math.floor;
  const rounded = new Date(roundTo(time.getTime() / step) * step).toISOString();

  if (planLimitReached()) {
    return Response.json(
      { error: "The planner has reached its daily search limit. Please try again tomorrow." },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const page = await searchConnections(from, to, rounded, via, minChange, cursor, arriveBy);
    const answer = arriveBy
      ? { ...page, connections: page.connections.filter((c) => Date.parse(c.arrival.time) <= time.getTime()) }
      : page;
    return Response.json(answer, {
      // Let the browser and Vercel's CDN reuse the answer for a while too.
      headers: { "Cache-Control": "public, max-age=300, s-maxage=900" },
    });
  } catch (error) {
    console.error("[api/plan]", error);
    return Response.json(
      { error: "Searching for connections is not available right now. Please try again later." },
      { status: 502 },
    );
  }
}
