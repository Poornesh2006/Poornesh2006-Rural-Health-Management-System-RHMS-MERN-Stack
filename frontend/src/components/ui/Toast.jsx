import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { FiAlertCircle, FiAlertTriangle, FiCheckCircle, FiInfo, FiX } from "react-icons/fi";
import i18n from "../../i18n";
import { SAVED_EVENT } from "../../services/api";
import { cn } from "../../lib/cn";

/*
 * Toast notifications — short success / error / info messages.
 *
 *   const toast = useToast();
 *   toast.success("Patient saved");
 *   toast.error(getErrorMessage(error));
 *
 * Messages are announced to screen readers (polite for info/success,
 * assertive for errors) and disappear after a few seconds.
 */

const ToastContext = createContext(null);

const toneStyles = {
  success: { icon: FiCheckCircle, className: "text-success" },
  error: { icon: FiAlertCircle, className: "text-danger" },
  warning: { icon: FiAlertTriangle, className: "text-warning" },
  info: { icon: FiInfo, className: "text-info" },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (tone, message, options = {}) => {
      if (!message) return;
      counter.current += 1;
      const id = counter.current;
      setToasts((current) => [...current.slice(-3), { id, tone, message, title: options.title }]);
      const duration = options.duration ?? (tone === "error" ? 7000 : 4000);
      window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (message, options) => show("success", message, options),
      error: (message, options) => show("error", message, options),
      warning: (message, options) => show("warning", message, options),
      info: (message, options) => show("info", message, options),
      dismiss,
    }),
    [dismiss, show],
  );

  // Pages without their own messages still confirm a save and explain a failure.
  useEffect(() => {
    const onSaved = () => show("success", i18n.t("ui.saved"));
    const onRejected = (event) => {
      if (!event.reason?.isAxiosError) return;
      event.preventDefault();
      const isChange = !/^get$/i.test(event.reason.config?.method || "get");
      if (isChange) show("error", getErrorMessage(event.reason));
    };
    window.addEventListener(SAVED_EVENT, onSaved);
    window.addEventListener("unhandledrejection", onRejected);
    return () => {
      window.removeEventListener(SAVED_EVENT, onSaved);
      window.removeEventListener("unhandledrejection", onRejected);
    };
  }, [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:bottom-auto sm:left-auto sm:top-0 sm:items-end">
        {toasts.map((toast) => {
          const { icon: Icon, className } = toneStyles[toast.tone] || toneStyles.info;
          return (
            <div
              key={toast.id}
              aria-live={toast.tone === "error" ? "assertive" : "polite"}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface p-3 pr-2 shadow-float"
              role={toast.tone === "error" ? "alert" : "status"}
            >
              <Icon aria-hidden="true" className={cn("mt-0.5 shrink-0", className)} size={18} />
              <div className="min-w-0 flex-1 text-sm">
                {toast.title ? <p className="font-semibold text-fg">{toast.title}</p> : null}
                <p className="text-fg-secondary">{toast.message}</p>
              </div>
              <button
                aria-label={i18n.t("ui.dismiss")}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-surface-hover"
                onClick={() => dismiss(toast.id)}
                type="button"
              >
                <FiX size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
}

/** Turns an axios / API error into a short, human-readable sentence. */
export function getErrorMessage(error, fallback = i18n.t("ui.genericError")) {
  if (!error) return fallback;
  if (error.code === "ERR_NETWORK" || error.message === "Network Error") {
    return i18n.t("ui.networkError");
  }
  const data = error.response?.data;
  if (data?.errors?.length) {
    const first = data.errors[0];
    return first.message || first.msg || data.message || fallback;
  }
  if (error.response?.status === 403) return i18n.t("ui.forbidden");
  if (error.response?.status >= 500) return data?.message && !/undefined|cannot read/i.test(data.message) ? data.message : fallback;
  return data?.message || error.message || fallback;
}
