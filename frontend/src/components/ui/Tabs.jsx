import { useRef } from "react";
import { cn } from "../../lib/cn";

/**
 * Segmented tabs with keyboard support (Left/Right/Home/End).
 * items: [{ value, label, count? }]
 */
export function Tabs({ items, value, onChange, className, ariaLabel = "Sections" }) {
  const listRef = useRef(null);

  function handleKeyDown(event) {
    const index = items.findIndex((item) => item.value === value);
    let next = null;
    if (event.key === "ArrowRight") next = (index + 1) % items.length;
    if (event.key === "ArrowLeft") next = (index - 1 + items.length) % items.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = items.length - 1;
    if (next === null) return;
    event.preventDefault();
    onChange(items[next].value);
    listRef.current?.querySelectorAll("[role=tab]")[next]?.focus();
  }

  return (
    <div className={cn("-mx-1 overflow-x-auto px-1", className)}>
      <div
        ref={listRef}
        aria-label={ariaLabel}
        className="inline-flex min-w-max gap-1 rounded-lg border border-line bg-surface-muted p-1"
        onKeyDown={handleKeyDown}
        role="tablist"
      >
        {items.map((item) => {
          const selected = value === item.value;
          return (
            <button
              key={item.value}
              aria-selected={selected}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
                selected ? "bg-surface text-primary shadow-quiet" : "text-fg-secondary hover:text-fg",
              )}
              onClick={() => onChange(item.value)}
              role="tab"
              tabIndex={selected ? 0 : -1}
              type="button"
            >
              {item.label}
              {item.count != null ? (
                <span className={cn("rounded-full px-1.5 text-xs", selected ? "bg-primary-soft" : "bg-surface")}>{item.count}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
