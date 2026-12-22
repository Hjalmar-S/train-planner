// Transitous mostly knows cities by their local names: "Cologne" finds a village in Italy, not Köln.
// This list turns common English and Swedish city names into the text that finds the right stations.

/** Local name -> English and Swedish names (lower case). */
const OTHER_NAMES: Record<string, string[]> = {
  // Germany, Austria, Switzerland
  münchen: ["munich"],
  köln: ["cologne", "koln"],
  nürnberg: ["nuremberg"],
  hannover: ["hanover"],
  braunschweig: ["brunswick"],
  koblenz: ["coblenz"],
  wien: ["vienna"],
  zürich: ["zurich"],
  genève: ["geneva", "geneve"],
  luzern: ["lucerne"],
  basel: ["basle"],
  // Nordic countries
  københavn: ["copenhagen", "köpenhamn", "kopenhamn"],
  aarhus: ["århus"],
  göteborg: ["gothenburg"],
  // Belgium, Netherlands, Luxembourg, France
  bruxelles: ["brussels", "bryssel"],
  antwerpen: ["antwerp"],
  brugge: ["bruges"],
  gent: ["ghent"],
  "den haag": ["the hague", "haag"],
  luxembourg: ["luxemburg"],
  // Italy
  roma: ["rome", "rom"],
  milano: ["milan"],
  venezia: ["venice", "venedig"],
  firenze: ["florence", "florens"],
  napoli: ["naples", "neapel"],
  torino: ["turin"],
  genova: ["genoa", "genua"],
  padova: ["padua"],
  // Czechia, Poland, Hungary and the Balkans
  praha: ["prague", "prag"],
  plzeň: ["pilsen"],
  warszawa: ["warsaw", "warsawa"],
  kraków: ["cracow", "krakow"],
  bucuresti: ["bucharest", "bukarest"],
  beograd: ["belgrade", "belgrad"],
  αθήνα: ["athens", "aten"],
  // Spain and Portugal
  sevilla: ["seville"],
  lisboa: ["lisbon", "lissabon"],
  porto: ["oporto"],
};

/** Cities where the name alone misses the main station or puts another one first. */
const NEEDS_STATION_NAME: Record<string, string> = {
  roma: "roma termini",
  venezia: "venezia santa lucia", // otherwise Mestre, on the mainland, comes first
  torino: "torino porta nuova",
  genova: "genova piazza principe",
  pisa: "pisa centrale",
  bari: "bari centrale",
  gent: "gent-sint-pieters",
  sevilla: "sevilla santa justa",
  porto: "porto campanhã",
};

const LOCAL_NAMES = new Map(
  Object.entries(OTHER_NAMES).flatMap(([local, others]) =>
    others.map((other): [string, string] => [other, local]),
  ),
);

/**
 * Turn what the user typed into the text we search for: "cologne" -> "köln",
 * "munich ost" -> "münchen ost". Other texts are returned unchanged.
 * `query` should already be trimmed and lower case.
 */
export function toLocalName(query: string): string {
  let text = query;
  for (const [other, local] of LOCAL_NAMES) {
    // The whole text, or a city name followed by more words (a certain station in the city).
    if (query === other || query.startsWith(`${other} `)) {
      text = local + query.slice(other.length);
      break;
    }
  }
  return NEEDS_STATION_NAME[text] ?? text;
}
