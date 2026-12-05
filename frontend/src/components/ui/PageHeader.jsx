import { Breadcrumbs } from "./Breadcrumbs";

/**
 * Top of every page: breadcrumbs, page title, one-line description and the
 * page's main actions (right-aligned on desktop, full-width row on mobile).
 * `eyebrow` is accepted for backwards compatibility but no longer shown —
 * the breadcrumb already tells the user where they are.
 */
export function PageHeader({ breadcrumbs, title, description, actions }) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {breadcrumbs?.length > 1 ? <Breadcrumbs items={breadcrumbs} /> : null}
        <h1 className="ui-heading mt-1">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-sm text-fg-secondary sm:text-[0.9375rem]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2 sm:shrink-0">{actions}</div> : null}
    </header>
  );
}
