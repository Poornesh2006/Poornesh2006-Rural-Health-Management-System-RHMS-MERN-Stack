import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import { DEFAULT_LANGUAGE, isSupportedLanguage, LANGUAGE_STORAGE_KEY, localeFor } from "./languages";

/*
 * Translations. English is bundled; other languages are separate files
 * (locales/<code>.json) loaded only when someone picks them.
 */
const loaders = import.meta.glob(["./locales/*.json", "!./locales/en.json"]);

async function loadBundle(code) {
  if (code === DEFAULT_LANGUAGE || i18n.hasResourceBundle(code, "translation")) return;
  const loader = loaders[`./locales/${code}.json`];
  if (!loader) throw new Error(`No translation file for "${code}"`);
  const module = await loader();
  i18n.addResourceBundle(code, "translation", module.default || module, true, true);
}

function markDocument(code) {
  document.documentElement.lang = code;
  document.documentElement.dataset.lang = code;
}

/** Switches the whole app to a language (loads its file first). */
export async function applyLanguage(code) {
  const next = isSupportedLanguage(code) ? code : DEFAULT_LANGUAGE;
  await loadBundle(next);
  await i18n.changeLanguage(next);
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
  markDocument(next);
  return next;
}

/**
 * Translate outside a React hook (module constants, helpers, event handlers).
 * Pages re-mount on a language change (see AppShell), so these stay current.
 */
export const tr = (key, options) => i18n.t(key, options);

/**
 * A status / type code from the server ("partially_dispensed", "in_consultation")
 * as words in the current language (locale key "codes.<code>"). Unknown codes
 * fall back to the code with spaces, so a new status never shows blank.
 */
export const codeLabel = (code) =>
  code == null || code === "" ? "" : i18n.t(`codes.${code}`, { defaultValue: String(code).replaceAll("_", " ") });

/** The current language's locale for dates and numbers, e.g. "ta-IN". */
export const currentLocale = () => localeFor(i18n.language);

i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  // Tamil names arrive after the page is drawn; see utils/names.js.
  react: { bindI18nStore: "added" },
  debug: false,
  interpolation: { escapeValue: false },
  returnNull: false,
  saveMissing: import.meta.env.DEV,
  missingKeyHandler(language, namespace, key) {
    if (import.meta.env.DEV) {
      console.warn(`Missing ${language} translation: ${namespace ? `${namespace}:` : ""}${key}`);
    }
  },
});

/** Called once before the first render: restores the last language used on this device. */
export function initLanguage() {
  const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY) || DEFAULT_LANGUAGE;
  markDocument(DEFAULT_LANGUAGE);
  return applyLanguage(saved).catch(() => applyLanguage(DEFAULT_LANGUAGE));
}

export default i18n;
