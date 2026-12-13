"use client";

// Map with the train rides of one connection. Uses Leaflet with OpenStreetMap tiles.
// Leaflet needs the browser's `window`, so this component is only loaded in the browser (see TripForm).

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { Connection, ConnectionStop, LatLon } from "@/lib/transitous/types";
import { legColor } from "@/lib/legColors";

/** What the map shows before there is a connection: most of Europe. */
const EUROPE_CENTER: LatLon = [50, 10];
const EUROPE_ZOOM = 4;

/** Zoom the map so the whole connection is visible, each time a new one is chosen. */
function FitToRoute({ connection }: { connection?: Connection }) {
  const map = useMap();
  useEffect(() => {
    const points = connection?.legs.flatMap((leg) => leg.path) ?? [];
    if (points.length > 0) {
      map.fitBounds(points, { padding: [24, 24] });
    }
  }, [map, connection]);
  return null;
}

function StationDot({ stop, big }: { stop: ConnectionStop; big?: boolean }) {
  return (
    <CircleMarker
      center={[stop.lat, stop.lon]}
      radius={big ? 7 : 5}
      pathOptions={{ color: "#18181b", weight: 2, fillColor: "#ffffff", fillOpacity: 1 }}
    >
      <Tooltip direction="top" offset={[0, -6]}>
        {stop.name}
      </Tooltip>
    </CircleMarker>
  );
}

export default function RouteMap({ connection }: { connection?: Connection }) {
  const legs = connection?.legs ?? [];

  return (
    <MapContainer center={EUROPE_CENTER} zoom={EUROPE_ZOOM} className="h-full w-full" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {legs.map((leg, i) => (
        <Polyline key={i} positions={leg.path} pathOptions={{ color: legColor(i), weight: 5, opacity: 0.85 }}>
          <Tooltip sticky>{leg.name}</Tooltip>
        </Polyline>
      ))}
      {legs.map((leg, i) => (
        // One dot where each ride starts (the start station and each change) ...
        <StationDot key={i} stop={leg.from} big={i === 0} />
      ))}
      {/* ... and one at the destination. */}
      {legs.length > 0 && <StationDot stop={legs[legs.length - 1].to} big />}
      <FitToRoute connection={connection} />
    </MapContainer>
  );
}
