import { useEffect } from "react";
import { FiAlertCircle, FiInbox } from "react-icons/fi";
import { cn } from "../../lib/cn";
import { Button } from "./Button";
import { tr } from "../../i18n";

/** Shown when a list has no data yet — explains why and offers the next step. */
export function EmptyState({ title, description, action, icon: Icon = FiInbox, className, compact = false, heading: Heading = "h3" }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-dashed border-line-strong bg-surface text-center",
        compact ? "px-4 py-8" : "px-6 py-12",
        className,
      )}
    >
      <div className="mx-auto max-w-sm">
        <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Icon aria-hidden="true" size={20} />
        </span>
        <Heading className="text-base font-semibold text-fg">{title}</Heading>
        {description ? <p className="mt-1 text-sm text-fg-secondary">{description}</p> : null}
        {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
      </div>
    </div>
  );
}

/** Shown when loading failed — with a Retry button. Tries again by itself when the internet is back. */
export function ErrorState({ title = tr("shared.loadFailed"), description, onRetry, className }) {
  useEffect(() => {
    if (!onRetry) return undefined;
    const retry = () => onRetry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [onRetry]);

  return (
    <div className={cn("rounded-xl border border-danger bg-danger-soft px-6 py-8 text-center", className)} role="alert">
      <FiAlertCircle aria-hidden="true" className="mx-auto mb-2 text-danger" size={22} />
      <h3 className="text-base font-semibold text-fg">{title}</h3>
      {description ? <p className="mt-1 text-sm text-fg-secondary">{description}</p> : null}
      {onRetry ? (
        <Button className="mt-4" onClick={onRetry} size="sm" variant="secondary">
          {tr("shared.tryAgain")}
        </Button>
      ) : null}
    </div>
  );
}
