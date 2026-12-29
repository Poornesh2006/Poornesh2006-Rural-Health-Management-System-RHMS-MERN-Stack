import { cn } from "../../lib/cn";

/** Small status label. Always pair colour with readable text (never colour alone). */
const toneClasses = {
  neutral: "bg-surface-muted text-fg-secondary ring-line",
  brand: "bg-primary-soft text-primary ring-transparent",
  success: "bg-success-soft text-success ring-transparent",
  warning: "bg-warning-soft text-warning ring-transparent",
  danger: "bg-danger-soft text-danger ring-transparent",
  info: "bg-info-soft text-info ring-transparent",
};

export function Badge({ children, className, tone = "neutral" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center min-w-0 gap-1 rounded-full [html[lang=en]_&]:whitespace-nowrap px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        toneClasses[tone] || toneClasses.neutral,
        className,
      )}
    >
      {children}
    </span>
  );
}
