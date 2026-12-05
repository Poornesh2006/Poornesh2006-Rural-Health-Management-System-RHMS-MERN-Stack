import i18n, { currentLocale } from "../i18n";
/*
 * Labels and formatting for next visits and medicine plans.
 * Dates from the server are "YYYY-MM-DD" (clinic-local) or ISO timestamps.
 */

/*
 * Medicine instructions ("Morning", "After food") are fixed choices, so they
 * are shown in the reader's language. Labels are read at render time, so a
 * language switch updates them. Medicine names and doses stay as written.
 */
const translated = (group, value) => i18n.t(`medicine.${group}.${value}`);
/** { morning: "Morning", ... } that always answers in the current language. */
const labelMap = (group, values) => new Proxy({}, { get: (_, key) => (values.includes(key) ? translated(group, key) : undefined) });

const option = (group, value, extra = {}) => ({ value, ...extra, get label() { return translated(group, value); } });

export const SLOT_OPTIONS = [option("slot", "morning", { time: "8:00 AM" }), option("slot", "afternoon", { time: "1:00 PM" }), option("slot", "night", { time: "8:00 PM" })];
export const SLOT_LABELS = labelMap("slot", ["morning", "afternoon", "night"]);

const FOOD_VALUES = ["after_food", "before_food", "with_food", "any_time"];
export const FOOD_OPTIONS = FOOD_VALUES.map((value) => option("food", value));
export const FOOD_LABELS = labelMap("food", FOOD_VALUES);

export const FORM_OPTIONS = ["tablet", "capsule", "syrup", "injection", "drops", "ointment", "inhaler", "other"];


const TIME_ZONE = "Asia/Kolkata";

/** "Thu, 10 Dec 2026, 10:30 am" */
export function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString(currentLocale(), {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "10:30 am" */
export function formatTime(value) {
  return value ? new Date(value).toLocaleTimeString(currentLocale(), { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" }) : "";
}

/** "10 Dec 2026" from "2026-12-10" (no time-zone shifting). */
export function formatDate(isoDate) {
  if (!isoDate) return "";
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(currentLocale(), { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
}

/** Today's clinic-local date as "YYYY-MM-DD". */
export function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
}

/** "YYYY-MM-DD" plus n days. */
export function addDays(isoDate, days) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** "in 3 days", "tomorrow", "today", "2 days ago" for a timestamp. */
export function relativeDay(value) {
  const target = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(value));
  const diff = Math.round((Date.parse(target) - Date.parse(todayIso())) / 86400000);
  return new Intl.RelativeTimeFormat(currentLocale(), { numeric: "auto" }).format(diff, "day");
}

/** "1 tablet · Morning, Night · After food" */
export function describeSchedule(medicine) {
  const slots = medicine.slots.map((slot) => SLOT_LABELS[slot]).join(", ");
  return [medicine.dose, slots, FOOD_LABELS[medicine.foodTiming]].filter(Boolean).join(" · ");
}

/** Maps a server validation error to { fieldName: message } for inline form errors. */
export function serverFieldErrors(error) {
  const list = error?.response?.data?.errors || [];
  return Object.fromEntries(list.filter((item) => item.field).map((item) => [item.field.split(".")[0], item.message]));
}
