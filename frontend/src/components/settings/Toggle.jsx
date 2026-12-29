/** Accessible on/off switch: a real checkbox styled as a toggle. */
export function Toggle({ checked, onChange, label, hint, id, disabled = false }) {
  return (
    <label className={`flex items-start justify-between gap-4 py-3 ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`} htmlFor={id}>
      <span>
        <span className="block font-medium text-fg">{label}</span>
        <span className="block text-sm text-fg-muted" id={`${id}-hint`}>
          {hint}
        </span>
      </span>
      <span className="relative mt-1 inline-flex shrink-0">
        <input aria-describedby={`${id}-hint`} aria-label={label} checked={checked} className="peer sr-only" disabled={disabled} id={id} onChange={(event) => onChange(event.target.checked)} role="switch" type="checkbox" />
        <span
          aria-hidden="true"
          className="h-6 w-11 rounded-full bg-line-strong transition-colors peer-checked:bg-primary peer-focus-visible:ring-[3px] peer-focus-visible:ring-[var(--color-focus-ring)]"
        />
        <span aria-hidden="true" className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
