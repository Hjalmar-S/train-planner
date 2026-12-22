// Colours for the train rides in a connection. The same colour is used on the map and in the timeline.
// They are dark enough for white text (the train names in the timeline) to be easy to read.
const LEG_COLORS = ["#2563eb", "#db2777", "#047857", "#b45309", "#7c3aed", "#0e7490"];

/** All night trains have this colour, so they are easy to spot. */
export const NIGHT_COLOR = "#1e1b4b";

/** Colour for the ride with this position in the connection (0 = first train). */
export function legColor(index: number, night: boolean): string {
  if (night) return NIGHT_COLOR;
  return LEG_COLORS[index % LEG_COLORS.length];
}
