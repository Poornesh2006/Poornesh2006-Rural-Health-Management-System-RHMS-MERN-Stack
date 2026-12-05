import { FiActivity, FiDroplet, FiHeart, FiThermometer } from "react-icons/fi";
import { MdMonitorWeight } from "react-icons/md";
import i18n, { currentLocale } from "../../i18n";

/*
 * Shared helpers for Health tracking screens (patient app and doctor view).
 * The warning thresholds come from the server (GET .../health -> ranges), so
 * the app and the server always agree on what "out of range" means.
 */

export const METRICS = ["bp", "sugar", "weight", "temperature", "pulse"];
export const SUGAR_CONTEXTS = ["fasting", "after_meal", "random"];
export const RANGES = ["week", "month", "3months"];
export const RANGE_DAYS = { week: 7, month: 30, "3months": 90 };

export const METRIC_ICONS = { bp: FiHeart, sugar: FiDroplet, weight: MdMonitorWeight, temperature: FiThermometer, pulse: FiActivity };

/** Fallback units (the server sends the same in `units`). */
export const UNITS = { bp: "mmHg", sugar: "mg/dL", weight: "kg", temperature: "°F", pulse: "bpm" };

export const STATUS_TONE = { normal: "success", low: "warning", high: "warning", urgent: "danger" };

/** Plausible values, for the form's own checks (same as the server's LIMITS). */
export const LIMITS = {
  systolic: [60, 260],
  diastolic: [30, 160],
  sugar: [20, 600],
  weight: [2, 300],
  temperature: [90, 110],
  pulse: [30, 220],
};

const t = (key, options) => i18n.t(key, options);

export const metricLabel = (metric) => t(`health.metrics.${metric}`);
export const contextLabel = (context) => (context ? t(`health.contexts.${context}`) : "");
export const statusLabel = (status) => t(`health.status.${status}`);

const number = (value) => (value == null ? "—" : new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 1 }).format(value));

/** "128/82" for BP, otherwise the number. */
export function formatReading(reading) {
  if (!reading) return "—";
  return reading.metric === "bp" ? `${number(reading.systolic)}/${number(reading.diastolic)}` : number(reading.value);
}

/** Average from the summary, formatted the same way. */
export function formatAverage(metric, average) {
  if (!average) return "—";
  return metric === "bp" ? `${number(average.systolic)}/${number(average.diastolic)}` : number(average.value);
}

export function formatWhen(value) {
  return new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

/** Gentle advice for a reading's status, in the app language. */
export function adviceFor(reading) {
  if (!reading || reading.status === "normal") return "";
  if (reading.status === "urgent") return t("health.advice.urgent");
  const side = reading.status === "low" ? "low" : "high";
  return t(`health.advice.${reading.metric}.${side}`, { defaultValue: t(`health.advice.generic.${side}`) });
}

/** "Daily at 8:00 AM and 8:00 PM" / "Every Monday at 7:30 AM". */
export function describePlanItem(item) {
  const times = item.times.map((time) => formatClock(time)).join(", ");
  if (item.frequency === "weekly") {
    return t("health.plan.weeklyAt", { day: weekdayName(item.weekday), times });
  }
  return t("health.plan.dailyAt", { times });
}

export function formatClock(hhmm) {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return new Intl.DateTimeFormat(currentLocale(), { hour: "numeric", minute: "2-digit" }).format(new Date(2026, 0, 1, hours, minutes));
}

/** ISO weekday (1 = Monday) in the app language. 2026-01-05 was a Monday. */
export function weekdayName(weekday) {
  return new Intl.DateTimeFormat(currentLocale(), { weekday: "long" }).format(new Date(2026, 0, 4 + weekday));
}

/** Clinic-local "YYYY-MM-DDTHH:mm" for the date-time field, now. */
export function nowForInput() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}
