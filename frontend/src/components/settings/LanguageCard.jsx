import { useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import { FiCheck, FiGlobe } from "react-icons/fi";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { useToast } from "../ui/Toast";
import { useLanguage } from "../../hooks/useLanguage";

/**
 * Settings -> Language. One tap switches the whole app and saves the choice
 * to the account (reminders, SMS and WhatsApp follow it too).
 */
export function LanguageCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const { language, languages, setLanguage } = useLanguage();
  const [saving, setSaving] = useState("");

  async function choose(code) {
    if (code === language) return;
    setSaving(code);
    try {
      const next = await setLanguage(code);
      // Shown in the new language (this render's t still speaks the old one).
      toast.success(i18n.t("languageSettings.saved", { lng: next }));
    } finally {
      setSaving("");
    }
  }

  return (
    <Card>
      <CardHeader description={t("languageSettings.description")} title={t("languageSettings.title")} />
      <CardContent>
        <div aria-label={t("languageSettings.title")} className="grid gap-3 sm:grid-cols-2" role="radiogroup">
          {languages.map((item) => {
            const selected = item.code === language;
            return (
              <button
                aria-checked={selected}
                className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
                  selected ? "border-primary bg-primary-soft" : "border-line hover:bg-surface-hover"
                }`}
                disabled={Boolean(saving)}
                key={item.code}
                lang={item.code}
                onClick={() => choose(item.code)}
                role="radio"
                type="button"
              >
                <span className="flex items-center gap-3">
                  <FiGlobe aria-hidden="true" className="text-primary" size={18} />
                  <span className="text-base font-semibold text-fg">{item.label}</span>
                </span>
                {selected ? <FiCheck aria-hidden="true" className="text-primary" size={18} /> : null}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-fg-muted">{t("languageSettings.note")}</p>
      </CardContent>
    </Card>
  );
}
