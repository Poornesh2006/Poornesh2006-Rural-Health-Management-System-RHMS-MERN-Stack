import { forwardRef } from "react";
import { cn } from "../../lib/cn";
import { Spinner } from "./Spinner";

/**
 * The one button used across RHMS.
 *  variant: primary | secondary | outline | ghost | danger | success
 *  size:    sm (36px) | md (40px) | lg (44px) | icon (40px square)
 *  loading: shows a spinner, disables the button and blocks double-submits.
 */
const variantClasses = {
  primary: "bg-primary text-fg-inverse hover:bg-primary-hover",
  secondary: "border border-line-strong bg-surface text-fg hover:bg-surface-hover",
  outline: "border border-line-strong bg-transparent text-fg hover:bg-surface-hover",
  ghost: "bg-transparent text-fg-secondary hover:bg-surface-hover hover:text-fg",
  danger: "bg-danger text-white hover:opacity-90 [:root[data-theme=dark]_&]:text-fg-inverse",
  success: "bg-success text-white hover:opacity-90 [:root[data-theme=dark]_&]:text-fg-inverse",
};

const sizeClasses = {
  sm: "h-9 rounded-lg px-3 text-sm",
  md: "h-10 rounded-lg px-4 text-sm",
  lg: "h-11 rounded-lg px-5 text-base",
  icon: "h-10 w-10 rounded-lg",
};

export const Button = forwardRef(function Button(
  { className, variant = "primary", size = "md", asChild = false, loading = false, disabled, children, type = "button", ...props },
  ref,
) {
  const classes = cn(
    "tap inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors duration-150",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]",
    "disabled:cursor-not-allowed disabled:opacity-55",
    variantClasses[variant] || variantClasses.primary,
    sizeClasses[size] || sizeClasses.md,
    className,
  );

  // asChild: render as a non-interactive span (used inside <Link>) to avoid nested buttons.
  if (asChild) {
    return (
      <span ref={ref} className={classes} {...props}>
        {children}
      </span>
    );
  }

  return (
    <button ref={ref} aria-busy={loading || undefined} className={classes} disabled={disabled || loading} type={type} {...props}>
      {loading ? <Spinner size={16} /> : null}
      {children}
    </button>
  );
});
