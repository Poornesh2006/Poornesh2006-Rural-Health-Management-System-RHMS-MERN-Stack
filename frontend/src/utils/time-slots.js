import { currentLocale } from "../i18n";
/** "14:30" -> "2:30 pm" */
export function clock(time) {
  if (!time) return "";
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(Date.UTC(2000, 0, 1, hours, minutes)).toLocaleTimeString(currentLocale(), { timeZone: "UTC", hour: "numeric", minute: "2-digit" });
}

/** "2026-12-07" -> "Mon, 7 Dec" */
export function shortDay(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(currentLocale(), { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
}

export const MAX_BOOKING_DAYS_AHEAD = 90;
