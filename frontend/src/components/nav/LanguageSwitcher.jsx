import { useTranslation } from "react-i18next";
import { FiGlobe } from "react-icons/fi";
import { useLanguage } from "../../hooks/useLanguage";

/** Language picker (the list comes from i18n/languages.js). `compact` hides the visible label (top bar). */
export function LanguageSwitcher({ compact = false }) {
  const { t } = useTranslation();
  const { language, languages, setLanguage } = useLanguage();

  return (
    <label className="flex items-center gap-2 text-sm text-fg-secondary">
      {compact ? <FiGlobe aria-hidden="true" className="hidden sm:block text-fg-muted" size={16} /> : <span>{t("common.language")}</span>}
      <select
        aria-label={t("common.language")}
        className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-fg"
        onChange={(event) => setLanguage(event.target.value)}
        value={language}
      >
        {languages.map((item) => (
          <option key={item.code} lang={item.code} value={item.code}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}
