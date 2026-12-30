import axios from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

export const ACCESS_TOKEN_KEY = "rhms-access-token";
export const REFRESH_TOKEN_KEY = "rhms-refresh-token";

/**
 * Family accounts: the patient ID of the family member being viewed (empty =
 * yourself). Sent as X-Patient-Id on patient-app (/me) calls only; the server
 * checks the family link on every request.
 */
export const VIEWING_PATIENT_KEY = "rhms-viewing-patient";
/** Fired when the server refuses the chosen family member (link removed). */
export const FAMILY_ACCESS_LOST_EVENT = "rhms-family-access-lost";

const isPatientAppCall = (url = "") => url === "/me" || url.startsWith("/me/") || url.startsWith("/me?");

/** Fired when the session can't be refreshed; AuthContext listens and signs the user out. */
export const SESSION_EXPIRED_EVENT = "rhms-session-expired";

export const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(ACCESS_TOKEN_KEY);
  const facilityId = window.localStorage.getItem("rhms-active-facility-id");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (facilityId) {
    config.headers["x-facility-id"] = facilityId;
  }

  // Downloads (prescriptions, receipts) come back in the reader's language.
  config.headers["Accept-Language"] = document.documentElement.lang || "en";

  const viewing = window.localStorage.getItem(VIEWING_PATIENT_KEY);
  if (viewing && isPatientAppCall(config.url)) {
    config.headers["X-Patient-Id"] = viewing;
  }

  return config;
});

/*
 * Silent token refresh.
 * Access tokens last ~1 hour. When a request fails with 401, we ask the
 * server for a new access token once (sharing one refresh call between all
 * requests that failed at the same time) and retry. If refreshing fails the
 * session is over and the user is sent to the sign-in page.
 */
let refreshPromise = null;

function isAuthEndpoint(url = "") {
  return /\/auth\/(login|refresh|logout)$/.test(url);
}

async function refreshAccessToken() {
  const refreshToken = window.localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) throw new Error("No refresh token");

  // Plain axios (not `api`) so this call can't trigger the interceptor again.
  const response = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken });
  const { accessToken, refreshToken: renewed, user } = response.data.data;
  window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (renewed) window.localStorage.setItem(REFRESH_TOKEN_KEY, renewed);
  if (user) window.localStorage.setItem("rhms-user", JSON.stringify(user));
  return accessToken;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    // The family link was removed while viewing that member: go back to "me".
    if (status === 403 && original?.headers?.["X-Patient-Id"]) {
      window.dispatchEvent(new CustomEvent(FAMILY_ACCESS_LOST_EVENT));
    }

    if (status !== 401 || !original || original._retried || isAuthEndpoint(original.url)) {
      return Promise.reject(error);
    }

    original._retried = true;
    try {
      refreshPromise = refreshPromise || refreshAccessToken();
      const token = await refreshPromise;
      original.headers = { ...original.headers, Authorization: `Bearer ${token}` };
      return api(original);
    } catch (refreshError) {
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
      return Promise.reject(error);
    } finally {
      refreshPromise = null;
    }
  },
);

/** Heard by the toast area, which confirms the save. */
export const SAVED_EVENT = "rhms-saved";

/**
 * Same as `api` for changes, and says "Saved" when the server accepts them.
 * Failures that a page doesn't handle itself are shown by the toast area too.
 */
export const saving = Object.fromEntries(
  ["post", "put", "patch", "delete"].map((method) => [
    method,
    async (...args) => {
      const response = await api[method](...args);
      window.dispatchEvent(new Event(SAVED_EVENT));
      return response;
    },
  ]),
);
