import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { api } from "../services/api";

/*
 * Display settings live on the account (user_settings table): theme, reduced
 * motion, the welcome screen and the compact sidebar. This device keeps a
 * copy in localStorage only so the first paint uses the right theme before
 * the account has loaded.
 */
export const WELCOME_CACHE_KEY = "rhms-welcome-enabled";
export const SIDEBAR_CACHE_KEY = "rhms-sidebar-compact";

const DisplaySettingsContext = createContext(null);

function cache(settings) {
  window.localStorage.setItem(WELCOME_CACHE_KEY, String(settings.showWelcome));
  window.localStorage.setItem(SIDEBAR_CACHE_KEY, String(settings.sidebarCompact));
}

/** Loads the signed-in person's settings, applies them and saves later changes. */
export function useAccountDisplaySync() {
  const { user } = useAuth();
  const { themeMode, setThemeMode, reduceMotion, setReduceMotion } = useTheme();
  const userId = user?._id || user?.id || user?.sub || user?.email || "";
  const [settings, setSettings] = useState(null);
  const saved = useRef(null); // last values the server has

  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    api
      .get("/auth/display-settings")
      .then((response) => {
        if (cancelled) return;
        const next = response.data.data;
        saved.current = next;
        cache(next);
        setThemeMode(next.theme);
        setReduceMotion(next.reduceMotion);
        setSettings(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const save = useCallback(async (patch) => {
    if (!saved.current) return;
    const changed = Object.fromEntries(Object.entries(patch).filter(([key, value]) => saved.current[key] !== value));
    if (!Object.keys(changed).length) return;
    saved.current = { ...saved.current, ...changed };
    setSettings(saved.current);
    cache(saved.current);
    const response = await api.put("/auth/display-settings", changed).catch(() => null);
    if (response) saved.current = response.data.data;
  }, []);

  // Theme and motion can be changed from several places; save whichever changes.
  useEffect(() => {
    if (settings) save({ theme: themeMode, reduceMotion });
  }, [themeMode, reduceMotion, settings, save]);

  return { settings, save };
}

export const DisplaySettingsProvider = DisplaySettingsContext.Provider;

/** { settings, save } inside the signed-in app. */
export function useDisplaySettings() {
  return useContext(DisplaySettingsContext) || { settings: null, save: async () => {} };
}
