import { useTranslation } from "react-i18next";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { Button } from "./Button";

/** "Showing 11–20 of 57" with Previous / Next buttons. */
export function Pagination({ page, limit, total, onChange, className = "" }) {
  const { t } = useTranslation();
  if (!total) return null;
  const pages = Math.max(1, Math.ceil(total / limit));
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <nav aria-label={t("ui.pages")} className={`flex flex-wrap items-center justify-between gap-3 text-sm ${className}`}>
      <p className="text-fg-muted" role="status">
        {t("ui.showing", { from, to, total })}
      </p>
      <div className="flex items-center gap-2">
        <Button aria-label={t("ui.previousPage")} disabled={page <= 1} onClick={() => onChange(page - 1)} size="sm" variant="outline">
          <FiChevronLeft aria-hidden="true" size={16} /> {t("ui.previous")}
        </Button>
        <span className="tabular-nums text-fg-secondary">
          {page} / {pages}
        </span>
        <Button aria-label={t("ui.nextPage")} disabled={page >= pages} onClick={() => onChange(page + 1)} size="sm" variant="outline">
          {t("ui.next")} <FiChevronRight aria-hidden="true" size={16} />
        </Button>
      </div>
    </nav>
  );
}
