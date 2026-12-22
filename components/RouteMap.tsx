"use client";

// Map with the chosen connection for each leg of the trip. Uses Leaflet with OpenStreetMap tiles.
// The leg being looked at is drawn in colour (one colour per train, night trains always dark blue); the other legs are grey.
// Leaflet needs the browser's `window`, so this component is only loaded in the browser (see TripPlanner).

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { Connection, LatLon } from "@/lib/transitous/types";
import { legColor } from "@/lib/legColors";

/** What the map shows before there is a connection: most of Europe. */
const EUROPE_CENTER: LatLon = [50, 10];
const EUROPE_ZOOM = 4;
const OTHER_LEG_COLOR = "#a1a1aa";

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

/** Anything with a name and a position: a station of the trip or a stop in a connection. */
interface Point {
  name: string;
  lat: number;
  lon: number;
}

function StationDot({ stop, big }: { stop: Point; big?: boolean }) {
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

/** The trains of one connection, in colour (active) or grey. */
function ConnectionLines({ connection, active }: { connection: Connection; active: boolean }) {
  return connection.legs.map((leg, i) => (
    <Polyline
      key={i}
      positions={leg.path}
      pathOptions={
        active
          ? { color: legColor(i, leg.night), weight: 5, opacity: 0.85 }
          : { color: OTHER_LEG_COLOR, weight: 4, opacity: 0.8 }
      }
    >
      <Tooltip sticky>{leg.name}</Tooltip>
    </Polyline>
  ));
}

interface Props {
  /** The chosen connection for each leg of the trip (undefined if there is none yet). */
  connections: (Connection | undefined)[];
  /** The leg to draw in colour and zoom to. */
  activeIndex: number;
  /** The stations chosen for the trip, shown as dots even before a search. */
  stations: Point[];
}

export default function RouteMap({ connections, activeIndex, stations }: Props) {
  const active = connections[activeIndex];

  return (
    <MapContainer center={EUROPE_CENTER} zoom={EUROPE_ZOOM} className="h-full w-full" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {/* Grey legs first, so the active one is drawn on top. */}
      {connections.map(
        (connection, i) => connection && i !== activeIndex && <ConnectionLines key={i} connection={connection} active={false} />,
      )}
      {active && <ConnectionLines connection={active} active />}
      {/* A big dot at each stop of the trip ... */}
      {stations.map((station, i) => (
        <StationDot key={`stop-${i}`} stop={station} big />
      ))}
      {/* ... and a small one at each change within the active leg. */}
      {active?.legs.slice(1).map((leg, i) => <StationDot key={`change-${i}`} stop={leg.from} />)}
      <FitToRoute connection={active} />
    </MapContainer>
  );
}
