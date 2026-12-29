import { cn } from "../../lib/cn";

/** Plain white panel: 12px radius, 1px border, soft shadow, 20px padding. */
export function Card({ children, className, hover = false, as: Tag = "article", ...props }) {
  return (
    <Tag
      className={cn(
        "rounded-xl border border-line bg-surface p-5 shadow-soft",
        hover && "transition-colors hover:border-line-strong",
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({ eyebrow, title, description, action, className }) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="ui-eyebrow">{eyebrow}</p> : null}
        {title ? <h3 className={cn("ui-heading-sm", eyebrow && "mt-1")}>{title}</h3> : null}
        {description ? <p className="mt-1 max-w-2xl text-sm text-fg-secondary">{description}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

export function CardContent({ children, className }) {
  return <div className={cn("mt-4", className)}>{children}</div>;
}
