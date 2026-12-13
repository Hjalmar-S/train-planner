// Colours for the train rides in a connection. The same colour is used on the map and in the timeline.
const LEG_COLORS = ["#2563eb", "#db2777", "#059669", "#d97706", "#7c3aed", "#0891b2"];

/** Colour for the ride with this position in the connection (0 = first train). */
export function legColor(index: number): string {
  return LEG_COLORS[index % LEG_COLORS.length];
}
