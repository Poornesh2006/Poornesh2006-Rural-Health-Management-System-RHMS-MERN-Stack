import { readFileSync } from "node:fs";
import { DEFAULT_LANGUAGE, LANGUAGE_CODES, LOCALE_FOR } from "../constants/languages.js";

/*
 * Server-side texts (reminders, notifications, SMS / WhatsApp) in each
 * language, from src/locales/<code>.json. A text missing in one language
 * falls back to English, so a half-translated file never breaks a reminder.
 */

const bundles = Object.fromEntries(
  LANGUAGE_CODES.map((code) => [code, JSON.parse(readFileSync(new URL(`../locales/${code}.json`, import.meta.url), "utf8"))]),
);

const lookup = (bundle, key) => key.split(".").reduce((node, part) => (node == null ? undefined : node[part]), bundle);

/** A supported language code, else English. */
export const normaliseLanguage = (code) => (LANGUAGE_CODES.includes(code) ? code : DEFAULT_LANGUAGE);

/** The language the app is showing, sent with every request. */
export const requestLanguage = (request) => normaliseLanguage(String(request.get("accept-language") || "").slice(0, 2).toLowerCase());

/** "ta" -> "ta-IN" for luxon / Intl dates. */
export const localeOf = (code) => LOCALE_FOR[normaliseLanguage(code)] || LOCALE_FOR[DEFAULT_LANGUAGE];

/**
 * translate("ta", "reminder.dose.title", { medicine: "Amlodipine 5 mg" })
 * Placeholders are written {{name}}; missing values become "".
 */
export function translate(language, key, vars = {}) {
  const lang = normaliseLanguage(language);
  let text = lookup(bundles[lang], key);
  if (typeof text !== "string") text = lookup(bundles[DEFAULT_LANGUAGE], key);
  if (typeof text !== "string") return key;
  return text.replace(/\{\{(\w+)\}\}/g, (_, name) => (vars[name] == null ? "" : String(vars[name])));
}

/** Every key in English, for the i18n check script. */
export const bundlesForCheck = () => bundles;
