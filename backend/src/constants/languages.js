/*
 * Languages for server-side texts (reminders, notifications, SMS/WhatsApp).
 *
 * To add a language: add its code here and a matching src/locales/<code>.json
 * (copy en.json and translate the values). Missing texts fall back to English.
 * Keep this list in step with frontend/src/i18n/languages.js.
 */
export const LANGUAGE_CODES = ["en", "ta"];
export const DEFAULT_LANGUAGE = "en";

/** luxon / Intl locale for dates in each language. */
export const LOCALE_FOR = { en: "en-IN", ta: "ta-IN" };
