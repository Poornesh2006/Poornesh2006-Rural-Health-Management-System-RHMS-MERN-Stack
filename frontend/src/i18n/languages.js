/*
 * Languages the app can show.
 *
 * To add a language (e.g. Hindi):
 *   1. Copy locales/en.json to locales/hi.json and translate the values
 *      (keep the keys). `npm run i18n:check` lists anything missing.
 *   2. Add one line below: { code: "hi", label: "हिन्दी", locale: "hi-IN" }.
 *   3. Server: add backend/src/locales/hi.json and "hi" in
 *      backend/src/constants/languages.js (reminder and notification texts).
 * Fonts: Noto Sans fonts for Indian scripts are listed in src/fonts.js.
 */
export const LANGUAGES = [
  { code: "en", label: "English", locale: "en-IN" },
  { code: "ta", label: "தமிழ்", locale: "ta-IN" },
];

export const DEFAULT_LANGUAGE = "en";
export const LANGUAGE_STORAGE_KEY = "rhms-language";

export const isSupportedLanguage = (code) => LANGUAGES.some((language) => language.code === code);

/** "ta" -> "ta-IN", for dates and numbers. */
export const localeFor = (code) => LANGUAGES.find((language) => language.code === code)?.locale || "en-IN";
