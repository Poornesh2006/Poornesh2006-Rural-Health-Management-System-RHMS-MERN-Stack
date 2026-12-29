import { currentLocale } from "../i18n";

const TIME_ZONE = "Asia/Kolkata";

/** 1250 → "₹1,250", 50.5 → "₹50.50" */
export const formatRupees = (amount) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: Number.isInteger(Number(amount || 0)) ? 0 : 2 }).format(Number(amount || 0));

/** "30 Dec 2026" */
export const formatDay = (value, options = { day: "numeric", month: "short", year: "numeric" }) =>
  value ? new Date(value).toLocaleDateString(currentLocale(), { timeZone: TIME_ZONE, ...options }) : "";

/** "30 Dec, 6:05 pm" */
export const formatWhen = (value) =>
  value ? new Date(value).toLocaleString(currentLocale(), { timeZone: TIME_ZONE, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";

export const formatNumber = (value) => Number(value || 0).toLocaleString("en-IN");
