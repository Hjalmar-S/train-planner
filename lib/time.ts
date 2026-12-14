// Helpers for showing times in a station's local time zone.
// Times are stored and sent as ISO 8601 in UTC; only the display uses local time.

/** Use the time zone if the browser/server knows it, otherwise undefined (= the device's zone). */
function validTz(tz?: string): string | undefined {
  if (!tz) return undefined;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
}

/** Offset of a time zone from UTC at a given moment, in milliseconds. */
function tzOffsetMs(utcMs: number, tz?: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: validTz(tz),
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(utcMs));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/**
 * Turn a local date and time at a station ("2027-01-20", "08:00") into a UTC Date.
 * Handles summer/winter time.
 */
export function localToUtc(date: string, time: string, tz?: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, min);
  // The offset depends on the date (summer time), so check it once more after the first guess.
  const first = guess - tzOffsetMs(guess, tz);
  return new Date(guess - tzOffsetMs(first, tz));
}

/** "08:22" in the station's local time. */
export function formatTime(iso: string, tz?: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: validTz(tz),
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** "Wed 20 Jan" in the station's local time. */
export function formatDate(iso: string, tz?: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: validTz(tz),
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

/** Local calendar date as a number of days, for comparing dates in different zones. */
function localDay(iso: string, tz?: string): number {
  const text = new Intl.DateTimeFormat("en-CA", { timeZone: validTz(tz) }).format(new Date(iso));
  return Date.parse(`${text}T00:00:00Z`) / 86_400_000; // "2027-01-20" -> days since 1970
}

/** How many calendar days later the arrival is than the departure, each in its own local time. */
export function daysLater(from: { time: string; tz?: string }, to: { time: string; tz?: string }): number {
  return localDay(to.time, to.tz) - localDay(from.time, from.tz);
}

/** "13 h 5 min" or "45 min". */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

/** Today's date as "YYYY-MM-DD" in the given time zone (for date inputs). */
export function todayIn(tz?: string, addDays = 0): string {
  const text = new Intl.DateTimeFormat("en-CA", { timeZone: validTz(tz) }).format(new Date());
  const date = new Date(`${text}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + addDays);
  return date.toISOString().slice(0, 10);
}

/** The local calendar date ("YYYY-MM-DD") of a time at a station. */
export function localDate(iso: string, tz?: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: validTz(tz) }).format(new Date(iso));
}

/** Minutes since local midnight at a station, e.g. 19:30 -> 1170. */
export function localMinutes(iso: string, tz?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: validTz(tz),
    hourCycle: "h23",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(new Date(iso));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return get("hour") * 60 + get("minute");
}
