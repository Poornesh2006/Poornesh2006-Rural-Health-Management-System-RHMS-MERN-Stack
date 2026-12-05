import { createContext, useCallback, useContext, useRef, useState } from "react";
import { FiAlertTriangle } from "react-icons/fi";
import i18n from "../../i18n";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

/*
 * Promise-based confirmation for destructive or irreversible actions.
 *
 *   const confirm = useConfirm();
 *   if (await confirm({ title: "Delete report?", message: "This can't be undone.", confirmLabel: "Delete" })) {
 *     await api.delete(...);
 *   }
 */

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((options = {}) => {
    setState({
      title: options.title || i18n.t("ui.areYouSure"),
      message: options.message || "",
      confirmLabel: options.confirmLabel || i18n.t("ui.confirm"),
      cancelLabel: options.cancelLabel || i18n.t("common.cancel"),
      tone: options.tone || "danger",
    });
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = useCallback((result) => {
    resolver.current?.(result);
    resolver.current = null;
    setState(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        footer={
          <>
            <Button data-autofocus onClick={() => close(false)} variant="secondary">
              {state?.cancelLabel}
            </Button>
            <Button onClick={() => close(true)} variant={state?.tone === "danger" ? "danger" : "primary"}>
              {state?.confirmLabel}
            </Button>
          </>
        }
        onClose={() => close(false)}
        open={Boolean(state)}
        size="sm"
        title={state?.title}
      >
        <div className="flex gap-3">
          {state?.tone === "danger" ? (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
              <FiAlertTriangle aria-hidden="true" size={18} />
            </span>
          ) : null}
          <p className="text-sm text-fg-secondary">{state?.message}</p>
        </div>
      </Dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error("useConfirm must be used within ConfirmProvider");
  }
  return context;
}
