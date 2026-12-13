// Helpers for the train tracks we draw on the map.
import type { LatLon } from "./transitous/types";

/**
 * Decode a line in Google's "encoded polyline" format into [lat, lon] points.
 * Format: https://developers.google.com/maps/documentation/utilities/polylinealgorithm
 * Each number is stored as the difference from the previous point, in small 5-bit chunks.
 */
export function decodePolyline(encoded: string, precision: number): LatLon[] {
  const factor = 10 ** precision;
  const points: LatLon[] = [];
  let index = 0;
  let lat = 0;
  let lon = 0;

  function nextNumber(): number {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    // The lowest bit says if the number is negative.
    return result & 1 ? ~(result >> 1) : result >> 1;
  }

  while (index < encoded.length) {
    lat += nextNumber();
    lon += nextNumber();
    points.push([lat / factor, lon / factor]);
  }
  return points;
}

/** Distance between two points in kilometres (haversine formula). */
export function distanceKm([lat1, lon1]: LatLon, [lat2, lon2]: LatLon): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

/**
 * Keep only points that are at least `minKm` apart (plus the last point), rounded to about 10 m.
 * A long train ride can have thousands of points; this is plenty for drawing it on a map.
 */
export function thinOut(points: LatLon[], minKm: number): LatLon[] {
  const round = (n: number) => Math.round(n * 1e4) / 1e4;
  const kept: LatLon[] = [];
  for (const [i, point] of points.entries()) {
    const isLast = i === points.length - 1;
    if (kept.length === 0 || isLast || distanceKm(kept[kept.length - 1], point) >= minKm) {
      kept.push([round(point[0]), round(point[1])]);
    }
  }
  return kept;
}
