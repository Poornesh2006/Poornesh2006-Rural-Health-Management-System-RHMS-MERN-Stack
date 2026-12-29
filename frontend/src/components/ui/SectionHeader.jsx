import { cn } from "../../lib/cn";

/** Heading for a section inside a page. */
export function SectionHeader({ eyebrow, title, description, action, className }) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="ui-eyebrow">{eyebrow}</p> : null}
        <h2 className={cn("text-lg font-semibold text-fg", eyebrow && "mt-1")}>{title}</h2>
        {description ? <p className="mt-1 max-w-3xl text-sm text-fg-secondary">{description}</p> : null}
      </div>
      {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}
