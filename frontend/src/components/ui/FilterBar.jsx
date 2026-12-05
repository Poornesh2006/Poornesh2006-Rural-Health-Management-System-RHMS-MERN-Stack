import i18n from "../../i18n";
import { cn } from "../../lib/cn";

/**
 * Row of filter chips. Controlled when `value` + `onChange` are passed;
 * otherwise renders static chips (legacy usage).
 * filters: string[] | { value, label }[]
 */
export function FilterBar({ filters = [], value, onChange, ariaLabel = i18n.t("ui.filters") }) {
  return (
    <div aria-label={ariaLabel} className="flex flex-wrap gap-2" role="group">
      {filters.map((filter) => {
        const item = typeof filter === "string" ? { value: filter, label: filter } : filter;
        const active = value === item.value;
        return (
          <button
            key={item.value}
            aria-pressed={onChange ? active : undefined}
            className={cn(
              "inline-flex h-9 items-center rounded-full border px-3 text-sm font-medium transition-colors",
              active ? "border-primary bg-primary-soft text-primary" : "border-line-strong bg-surface text-fg-secondary hover:bg-surface-hover",
            )}
            onClick={() => onChange?.(active ? null : item.value)}
            type="button"
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
