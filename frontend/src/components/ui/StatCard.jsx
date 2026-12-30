import { cn } from "../../lib/cn";

/**
 * A single number with a label, e.g. "Patients today: 42".
 * `accent` (legacy) colours the small dot; `icon` shows in a tinted square.
 */
export function StatCard({ label, value, detail, accent, icon: Icon, className }) {
  return (
    <div className={cn("rounded-xl border border-line bg-surface p-4 shadow-soft sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2 break-words text-sm font-medium text-fg-secondary">
          {!Icon && accent ? <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: accent }} /> : null}
          {label}
        </p>
        {Icon ? (
          <span aria-hidden="true" className="hidden h-9 w-9 shrink-0 items-center min-[400px]:flex justify-center rounded-lg bg-primary-soft text-primary">
            <Icon size={18} />
          </span>
        ) : null}
      </div>
      <p className="ui-stat mt-2 text-2xl font-bold text-fg sm:text-3xl">{value ?? "—"}</p>
      {detail ? <p className="mt-1 text-sm text-fg-muted">{detail}</p> : null}
    </div>
  );
}
