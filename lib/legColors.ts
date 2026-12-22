// Colours for the train rides in a connection. The same colour is used on the map and in the timeline.
// They are dark enough for white text (the train names in the timeline) to be easy to read.
const LEG_COLORS = ["#2563eb", "#db2777", "#047857", "#b45309", "#7c3aed", "#0e7490"];

/** Colour for the ride with this position in the connection (0 = first train). */
export function legColor(index: number): string {
  return LEG_COLORS[index % LEG_COLORS.length];
}
