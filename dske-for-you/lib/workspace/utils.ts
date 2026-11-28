import type { Language } from "./data";

export type HoursRow = { dow: number; opens: string | null; closes: string | null };

export const DEFAULT_HOURS: HoursRow[] = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({
  dow,
  opens: dow === 5 ? "16:00:00" : "08:30:00",
  closes: "23:00:00",
}));

const timeParts = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { dow, minutes: (Number(get("hour")) % 24) * 60 + Number(get("minute")) };
};

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export const isOpen = (hours: HoursRow[], at: Date) => {
  const { dow, minutes } = timeParts(at);
  const row = hours.find((item) => item.dow === dow);
  return Boolean(row?.opens && row.closes && minutes >= toMinutes(row.opens) && minutes < toMinutes(row.closes));
};

const time12 = (value: string, language: Language) => {
  const hour = Number(value.slice(0, 2));
  const minute = value.slice(3, 5);
  if (language === "en") {
    const h = hour % 12 === 0 ? 12 : hour % 12;
    return `${h}${minute === "00" ? "" : `:${minute}`} ${hour < 12 ? "AM" : "PM"}`;
  }
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}${minute === "00" ? "" : `:${minute}`} ${hour < 12 ? "ص" : "م"}`;
};

export const statusLine = (hours: HoursRow[], now: Date, language: Language) => {
  const { dow, minutes } = timeParts(now);
  const row = hours.find((item) => item.dow === dow);
  if (isOpen(hours, now) && row?.closes) return language === "ar" ? `مفتوح لحد ${time12(row.closes, language)}` : `Open until ${time12(row.closes, language)}`;
  if (row?.opens && minutes < toMinutes(row.opens)) {
    return language === "ar" ? `مقفول — بنفتح النهارده ${time12(row.opens, language)}` : `Closed — opens today at ${time12(row.opens, language)}`;
  }
  return language === "ar" ? "مقفول — بنفتح في أقرب موعد متاح" : "Closed — opens at the next available time";
};

const FALLBACK_CODE = "WS1.demo-customer-001.000000";

export async function makeCheckinCode(customerId: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle || typeof TextEncoder === "undefined") return FALLBACK_CODE;
  const digest = await subtle.digest("SHA-256", new TextEncoder().encode(`ws1:${customerId}`));
  const checksum = [...new Uint8Array(digest)]
    .slice(0, 3)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `WS1.${customerId}.${checksum}`;
}

export function formatClock(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}
