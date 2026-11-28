// Africa/Cairo wall-clock helpers shared by the app and the API.
// Egypt observes DST, so never assume a fixed +02:00 offset.
import { DEFAULT_HOURS, type HoursRow } from "./utils";

export const CAIRO_TZ = "Africa/Cairo";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function cairoParts(at: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    dow: WEEKDAYS.indexOf(get("weekday")),
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
    second: Number(get("second")),
  };
}

/** Cairo calendar date as YYYY-MM-DD. */
export function cairoDate(at: Date): string {
  const p = cairoParts(at);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** The UTC instant of a Cairo wall-clock time ("HH:MM") on a Cairo date ("YYYY-MM-DD"). */
export function cairoInstant(date: string, hhmm: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const wanted = Date.UTC(y, m - 1, d, h, mi);
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const p = cairoParts(new Date(guess));
    const seen = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    guess += wanted - seen;
  }
  return new Date(guess);
}

export function dowOfDate(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Closing instant of a Cairo service date, or null when that day is closed. */
export function closingInstant(date: string, hours: HoursRow[] = DEFAULT_HOURS): Date | null {
  const row = hours.find((r) => r.dow === dowOfDate(date));
  return row?.closes ? cairoInstant(date, row.closes.slice(0, 5)) : null;
}

/** Opening/closing instants for a Cairo date. */
export function openWindow(date: string, hours: HoursRow[] = DEFAULT_HOURS): { opens: Date; closes: Date } | null {
  const row = hours.find((r) => r.dow === dowOfDate(date));
  if (!row?.opens || !row.closes) return null;
  return { opens: cairoInstant(date, row.opens.slice(0, 5)), closes: cairoInstant(date, row.closes.slice(0, 5)) };
}
