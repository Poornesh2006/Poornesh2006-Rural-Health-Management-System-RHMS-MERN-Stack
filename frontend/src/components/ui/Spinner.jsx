import { cn } from "../../lib/cn";

/** Small circular loading indicator. Pass `label` when it stands alone. */
export function Spinner({ size = 20, className, label }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)} role={label ? "status" : undefined}>
      <svg aria-hidden="true" className="animate-spin" fill="none" height={size} viewBox="0 0 24 24" width={size}>
        <circle cx="12" cy="12" opacity="0.25" r="10" stroke="currentColor" strokeWidth="3" />
        <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
      </svg>
      {label ? <span className="text-sm text-fg-secondary">{label}</span> : null}
    </span>
  );
}

/** Centered spinner for a whole section or page while data loads. */
export function LoadingBlock({ label = "Loading…", className }) {
  return (
    <div className={cn("flex min-h-[10rem] items-center justify-center text-primary", className)}>
      <Spinner label={label} size={24} />
    </div>
  );
}
