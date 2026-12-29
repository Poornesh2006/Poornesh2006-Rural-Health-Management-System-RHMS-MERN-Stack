import { forwardRef, useId } from "react";
import { cn } from "../../lib/cn";

/*
 * Form controls with built-in label, hint and error text.
 * Errors are announced to screen readers via aria-invalid + aria-describedby.
 */

const controlBase =
  "w-full rounded-lg border bg-surface px-3 text-sm text-fg placeholder:text-fg-muted transition-colors focus:outline-none focus:ring-[3px] focus:ring-[var(--color-focus-ring)] disabled:bg-surface-muted disabled:text-fg-muted";

function FieldShell({ id, label, hint, error, required, children, className }) {
  return (
    <div className={cn("block", className)}>
      {label ? (
        <label className="mb-1.5 block text-sm font-medium text-fg" htmlFor={id}>
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-0.5 text-danger">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="mt-1.5 text-sm text-danger" id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-sm text-fg-muted" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id, error, hint) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

export const Input = forwardRef(function Input(
  { className, wrapperClassName, label, hint, error, icon: Icon, trailing, id: idProp, required, ...props },
  ref,
) {
  const autoId = useId();
  const id = idProp || autoId;

  return (
    <FieldShell className={wrapperClassName} error={error} hint={hint} id={id} label={label} required={required}>
      <div className="relative">
        {/* `trailing`: optional element inside the right edge, e.g. a show-password button */}
        {trailing ? <div className="absolute right-1 top-1/2 z-10 -translate-y-1/2">{trailing}</div> : null}
        {Icon ? (
          <Icon aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" size={16} />
        ) : null}
        <input
          ref={ref}
          aria-describedby={describedBy(id, error, hint)}
          aria-invalid={error ? true : undefined}
          className={cn(
            controlBase,
            "h-10",
            Icon && "pl-9",
            trailing && "pr-11",
            error ? "border-danger focus:border-danger" : "border-line-strong focus:border-primary",
            className,
          )}
          id={id}
          required={required}
          {...props}
        />
      </div>
    </FieldShell>
  );
});

export const Select = forwardRef(function Select(
  { className, wrapperClassName, label, hint, error, id: idProp, required, children, ...props },
  ref,
) {
  const autoId = useId();
  const id = idProp || autoId;

  return (
    <FieldShell className={wrapperClassName} error={error} hint={hint} id={id} label={label} required={required}>
      <select
        ref={ref}
        aria-describedby={describedBy(id, error, hint)}
        aria-invalid={error ? true : undefined}
        className={cn(controlBase, "h-10 pr-8", error ? "border-danger" : "border-line-strong focus:border-primary", className)}
        id={id}
        required={required}
        {...props}
      >
        {children}
      </select>
    </FieldShell>
  );
});

export const Textarea = forwardRef(function Textarea(
  { className, wrapperClassName, label, hint, error, id: idProp, required, rows = 4, ...props },
  ref,
) {
  const autoId = useId();
  const id = idProp || autoId;

  return (
    <FieldShell className={wrapperClassName} error={error} hint={hint} id={id} label={label} required={required}>
      <textarea
        ref={ref}
        aria-describedby={describedBy(id, error, hint)}
        aria-invalid={error ? true : undefined}
        className={cn(controlBase, "py-2", error ? "border-danger" : "border-line-strong focus:border-primary", className)}
        id={id}
        required={required}
        rows={rows}
        {...props}
      />
    </FieldShell>
  );
});
