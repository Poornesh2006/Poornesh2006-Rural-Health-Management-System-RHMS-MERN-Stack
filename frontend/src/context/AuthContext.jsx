import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, SESSION_EXPIRED_EVENT, api } from "../services/api";
import { offlineDb } from "../services/offline-db";
import { forgetNames } from "../utils/names";

const AuthContext = createContext(null);
const USER_KEY = "rhms-user";

function getStoredUser() {
  const rawUser = window.localStorage.getItem(USER_KEY);
  if (!rawUser) return null;
  try {
    return JSON.parse(rawUser);
  } catch {
    return null;
  }
}

function clearStoredSession() {
  forgetNames();
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.localStorage.removeItem("rhms-active-facility-id");
  window.localStorage.removeItem("rhms-viewing-patient"); // family member being viewed
  window.sessionStorage.removeItem("rhms-show-welcome");
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getStoredUser);
  const [loading, setLoading] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  const saveUser = useCallback((nextUser) => {
    setUser(nextUser);
    if (nextUser) window.localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    if (nextUser?.tenant?.facilityId) {
      window.localStorage.setItem("rhms-active-facility-id", nextUser.tenant.facilityId);
    }
  }, []);

  /** Keeps the tokens and profile from any successful sign-in (password, code or sign-up). */
  const startSession = useCallback(
    async (request) => {
      setLoading(true);
      setSessionExpired(false);
      try {
        const response = await request();
        const { accessToken, refreshToken, user: nextUser, displaySettings } = response.data.data;
        window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
        window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
        // The welcome screen follows the setting saved on the account.
        const showWelcome = displaySettings ? displaySettings.showWelcome : window.localStorage.getItem("rhms-welcome-enabled") !== "false";
        if (displaySettings) window.localStorage.setItem("rhms-welcome-enabled", String(displaySettings.showWelcome));
        if (showWelcome && !nextUser?.mustChangePassword) {
          window.sessionStorage.setItem("rhms-show-welcome", "true");
        }
        saveUser(nextUser);
        return nextUser;
      } finally {
        setLoading(false);
      }
    },
    [saveUser],
  );

  // Refresh the profile on load (the API client renews an expired token silently).
  useEffect(() => {
    if (!window.localStorage.getItem(ACCESS_TOKEN_KEY)) return;

    api
      .get("/auth/profile")
      .then((response) => saveUser(response.data.data.user))
      .catch((error) => {
        if (error.response?.status === 401) {
          clearStoredSession();
          setUser(null);
        }
        // Offline / server down: keep the cached user so offline mode still works.
      });
  }, [saveUser]);

  // The API client couldn't renew the session → sign out locally.
  useEffect(() => {
    function handleExpired() {
      clearStoredSession();
      setUser(null);
      setSessionExpired(true);
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      sessionExpired,
      isAuthenticated: Boolean(user && window.localStorage.getItem(ACCESS_TOKEN_KEY)),
      isPatient: user?.role === "patient",
      /** Update the cached user after a profile change (e.g. password changed). */
      updateUser(patch) {
        saveUser({ ...(user || {}), ...patch });
      },
      login: (payload) => startSession(() => api.post("/auth/login", payload)),
      loginWithCode: (payload) => startSession(() => api.post("/auth/login-code", payload)),
      signUp: (payload) => startSession(() => api.post("/auth/signup", payload)),
      async logout() {
        const refreshToken = window.localStorage.getItem(REFRESH_TOKEN_KEY);
        if (refreshToken) {
          try {
            await api.post("/auth/logout", { refreshToken });
          } catch {
            // Ignore transport errors and clear the local session anyway.
          }
        }
        clearStoredSession();
        await offlineDb.clearAll();
        setUser(null);
      },
    }),
    [loading, saveUser, sessionExpired, startSession, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
