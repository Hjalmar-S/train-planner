// GET /api/stations?q=frankfurt
// Returns a list of train stations matching the text. Calls Transitous geocode (cached).
import type { NextRequest } from "next/server";
import { toLocalName } from "@/lib/transitous/cityNames";
import { searchStations } from "@/lib/transitous/geocode";

const MIN_LENGTH = 2;
const MAX_LENGTH = 100;

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();

  if (query.length < MIN_LENGTH || query.length > MAX_LENGTH) {
    return Response.json(
      { error: `Type between ${MIN_LENGTH} and ${MAX_LENGTH} characters.` },
      { status: 400 },
    );
  }

  try {
    const stations = await searchStations(toLocalName(query));
    return Response.json(
      { stations },
      {
        // Let the browser and Vercel's CDN reuse the answer too.
        headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
      },
    );
  } catch (error) {
    console.error("[api/stations]", error);
    return Response.json(
      { error: "Station search is not available right now. Please try again later." },
      { status: 502 },
    );
  }
}
