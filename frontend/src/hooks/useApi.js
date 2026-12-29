import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "../components/ui/Toast";
import { api } from "../services/api";

/**
 * Loads one address and keeps it up to date.
 *   const { data, loading, error, reload } = useApi("/billing/invoices", { page });
 * Pass url = null to wait. `every` re-reads quietly on that many milliseconds
 * while the tab is visible. An answer that arrives after a newer request is ignored.
 */
export function useApi(url, params, { every } = {}) {
  const [state, setState] = useState({ data: null, loading: Boolean(url), error: "" });
  const latest = useRef(0);
  const key = JSON.stringify(params || {});

  const load = useCallback(
    async ({ quiet = false } = {}) => {
      if (!url) return undefined;
      latest.current += 1;
      const id = latest.current;
      if (!quiet) setState((current) => ({ ...current, loading: true, error: "" }));
      try {
        const cleaned = Object.fromEntries(Object.entries(JSON.parse(key)).filter(([, value]) => value !== "" && value != null));
        const response = await api.get(url, { params: cleaned });
        if (id === latest.current) setState({ data: response.data.data, loading: false, error: "" });
        return response.data.data;
      } catch (error) {
        if (id === latest.current && !quiet) setState((current) => ({ ...current, loading: false, error: getErrorMessage(error) }));
        return undefined;
      }
    },
    [url, key],
  );

  useEffect(() => {
    load();
    return () => {
      latest.current += 1; // drop answers for an address we no longer show
    };
  }, [load]);

  useEffect(() => {
    if (!every || !url) return undefined;
    const timer = window.setInterval(() => document.visibilityState === "visible" && load({ quiet: true }), every);
    return () => window.clearInterval(timer);
  }, [every, load, url]);

  const setData = useCallback((data) => setState((current) => ({ ...current, data: typeof data === "function" ? data(current.data) : data })), []);
  return { ...state, reload: load, setData };
}
