import { useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { applyLanguage } from "../i18n";
import { LANGUAGES } from "../i18n/languages";
import { api } from "../services/api";

/**
 * The app language. Changing it switches every screen at once and, when
 * signed in, saves it to the account, so reminders, SMS and other devices
 * use the same language.
 */
export function useLanguage() {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const signedIn = Boolean(user);

  const setLanguage = useCallback(
    async (code) => {
      const next = await applyLanguage(code);
      if (signedIn) await api.put("/auth/language", { language: next }).catch(() => {});
      return next;
    },
    [signedIn],
  );

  return { language: i18n.language, languages: LANGUAGES, setLanguage };
}

/**
 * After sign-in: use the language saved on the account. If the person never
 * chose one, keep this device's language and save it to the account.
 */
export function useAccountLanguageSync() {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const userId = user?._id || user?.id || user?.sub || user?.email || "";

  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    api
      .get("/auth/language")
      .then(async (response) => {
        if (cancelled) return;
        const { language, chosen } = response.data.data;
        if (chosen && language !== i18n.language) await applyLanguage(language);
        else if (!chosen) await api.put("/auth/language", { language: i18n.language });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Only when a different person signs in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
}
