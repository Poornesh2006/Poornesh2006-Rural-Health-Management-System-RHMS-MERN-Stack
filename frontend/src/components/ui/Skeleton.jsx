import { cn } from "../../lib/cn";
import { tr } from "../../i18n";

/** Grey placeholder block shown while content loads. */
export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-lg bg-surface-muted", className)} />;
}

/** A few placeholder rows for tables and lists. */
export function SkeletonRows({ rows = 4, className }) {
  return (
    <div aria-busy="true" aria-label={tr("shared.loading")} className={cn("space-y-3", className)} role="status">
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton className="h-12 w-full" key={index} />
      ))}
    </div>
  );
}
