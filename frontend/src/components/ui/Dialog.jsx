import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { FiX } from "react-icons/fi";
import { cn } from "../../lib/cn";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible modal dialog.
 * - Esc and backdrop click close it (unless `dismissible` is false)
 * - Focus moves inside, is trapped while open, and returns to the trigger on close
 * - On phones it becomes a bottom sheet
 */
export function Dialog({ open, onClose, title, description, children, footer, size = "md", dismissible = true }) {
  const { t } = useTranslation();
  const panelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  // Keep the latest onClose without re-running the open/focus effect on each render.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;

    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Focus the first field (or the panel) once rendered.
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      const first = panel?.querySelector("[data-autofocus]") || panel?.querySelector(FOCUSABLE);
      (first || panel)?.focus();
    });

    function handleKeyDown(event) {
      if (event.key === "Escape" && dismissible) {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)];
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, dismissible]);

  if (!open) return null;

  const widths = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl" };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div aria-hidden="true" className="absolute inset-0 bg-slate-950/50" onClick={dismissible ? onClose : undefined} />
      <div
        ref={panelRef}
        aria-describedby={description ? descriptionId : undefined}
        aria-labelledby={titleId}
        aria-modal="true"
        className={cn(
          "relative flex max-h-[92vh] w-full flex-col rounded-t-xl border border-line bg-surface shadow-float sm:rounded-xl",
          widths[size] || widths.md,
        )}
        role="dialog"
        tabIndex={-1}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-fg" id={titleId}>
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-sm text-fg-secondary" id={descriptionId}>
                {description}
              </p>
            ) : null}
          </div>
          {dismissible ? (
            <button
              aria-label={t("ui.closeDialog")}
              className="-mr-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-hover hover:text-fg"
              onClick={onClose}
              type="button"
            >
              <FiX size={18} />
            </button>
          ) : null}
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-3 sm:flex-row sm:justify-end">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
